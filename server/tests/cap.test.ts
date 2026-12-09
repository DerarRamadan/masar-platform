import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { users } from '../db/schema';
import { authHeaders, createTestContext, loginAs, type TestContext } from './helpers';

describe('1. Atomic 7/7 National Supervision Cap Edge Cases', () => {
  let ctx: TestContext;
  let coordToken: string;

  beforeEach(async () => {
    ctx = await createTestContext();
    const auth = await loginAs(ctx.app, 'z.khalifa@zu.edu.ly');
    coordToken = auth.token;
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  async function createUnassignedThesis(suffix: string): Promise<string> {
    const studentId = `stu-cap-${suffix}`;
    const now = new Date();
    ctx.bundle.db
      .insert(users)
      .values({
        id: studentId,
        name: `طالب اختبار ${suffix}`,
        fullName: `طالب اختبار ${suffix}`,
        email: `cap.${suffix}@zu.edu.ly`,
        emailVerified: true,
        passwordHash: '',
        role: 'student',
        academicDegree: 'طالب دراسات عليا',
        department: 'هندسة البرمجيات',
        whatsapp: '+218920000000',
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses',
      headers: authHeaders(coordToken),
      payload: {
        title: `تطوير نموذج ذكي لإدارة الرسائل الجامعية — اختبار ${suffix}`,
        abstract: 'ملخص علمي متكامل يوضح المشكلة البحثية والمنهجية المقترحة والنتائج المتوقعة بدقة عالية.',
        keywords: ['هندسة البرمجيات', 'الأنظمة الذكية'],
        studentId,
      },
    });
    expect(res.statusCode).toBe(201);
    return res.json<{ id: string }>().id;
  }

  it('allows assigning the 7th student and rejects the 8th with 409 Arabic breakdown', async () => {
    // fac-03 (د. أسماء مصطفى الخماس) starts at 5 Zawia + 1 External = 6/7
    const th7 = await createUnassignedThesis('7');
    const th8 = await createUnassignedThesis('8');

    const assign7 = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${th7}/supervisor`,
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-03' },
    });
    expect(assign7.statusCode).toBe(200);

    // 8th student MUST fail atomically with 409 NATIONAL_SUPERVISION_CAP_REACHED
    const assign8 = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${th8}/supervisor`,
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-03' },
    });
    expect(assign8.statusCode).toBe(409);
    const body = assign8.json<{ error: { code: string; message: string } }>();
    expect(body.error.code).toBe('NATIONAL_SUPERVISION_CAP_REACHED');
    expect(body.error.message).toContain('6 جامعة الزاوية');
    expect(body.error.message).toContain('1 جامعات أخرى');
  });

  it('rejects assignment when supervisor has 4 Zawia + 3 External = 7/7', async () => {
    // fac-04 (أ.د. العجيلي كشلاف) has 4 Zawia + 3 External = 7/7
    const thNew = await createUnassignedThesis('4plus3');

    const res = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${thNew}/supervisor`,
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-04' },
    });

    expect(res.statusCode).toBe(409);
    const body = res.json<{ error: { code: string; message: string } }>();
    expect(body.error.code).toBe('NATIONAL_SUPERVISION_CAP_REACHED');
    expect(body.error.message).toContain('4 جامعة الزاوية');
    expect(body.error.message).toContain('3 جامعات أخرى');
  });

  it('rejects duplicate/concurrent assignment to the same thesis and supervisor', async () => {
    // fac-05 (د. صلاح الدين ريحان) starts at 3 Zawia + 1 External = 4/7
    const th = await createUnassignedThesis('dup');

    const first = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${th}/supervisor`,
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-05' },
    });
    expect(first.statusCode).toBe(200);

    const duplicate = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${th}/supervisor`,
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-05' },
    });
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.json<{ error: { code: string } }>().error.code).toBe('DUPLICATE_SUPERVISION');

    // Concurrent race test: fac-03 starts at 6/7; 2 concurrent requests for 2 distinct theses -> only 1 succeeds, 1 gets 409
    const thA = await createUnassignedThesis('raceA');
    const thB = await createUnassignedThesis('raceB');
    const [resA, resB] = await Promise.all([
      ctx.app.inject({
        method: 'PATCH',
        url: `/api/theses/${thA}/supervisor`,
        headers: authHeaders(coordToken),
        payload: { supervisorId: 'fac-03' },
      }),
      ctx.app.inject({
        method: 'PATCH',
        url: `/api/theses/${thB}/supervisor`,
        headers: authHeaders(coordToken),
        payload: { supervisorId: 'fac-03' },
      }),
    ]);
    const codes = [resA.statusCode, resB.statusCode].sort();
    expect(codes).toEqual([200, 409]);
  });

  it('frees a supervision slot when a thesis transitions to completed or withdrawn', async () => {
    // th-15 is already at Stage 4 with fac-03 (6/7). Complete th-15 -> fac-03 drops to 5/7!
    await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-15/checklist/chk-15-3',
      headers: authHeaders(coordToken),
    });
    const completeRes = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-15/status',
      headers: authHeaders(coordToken),
      payload: { status: 'completed' },
    });
    expect(completeRes.statusCode).toBe(200);

    // Fill fac-03 back up to 7/7 using two new theses, then withdraw one to free a slot
    const th6 = await createUnassignedThesis('release-6');
    const th7 = await createUnassignedThesis('release-7');
    const thThird = await createUnassignedThesis('release-3');

    expect((await ctx.app.inject({ method: 'PATCH', url: `/api/theses/${th6}/supervisor`, headers: authHeaders(coordToken), payload: { supervisorId: 'fac-03' } })).statusCode).toBe(200);
    expect((await ctx.app.inject({ method: 'PATCH', url: `/api/theses/${th7}/supervisor`, headers: authHeaders(coordToken), payload: { supervisorId: 'fac-03' } })).statusCode).toBe(200);

    // Mark th7 as withdrawn -> frees 1 slot (back to 6/7)
    const withdrawRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${th7}/status`,
      headers: authHeaders(coordToken),
      payload: { status: 'withdrawn' },
    });
    expect(withdrawRes.statusCode).toBe(200);

    // Now thThird CAN be assigned
    const assignThird = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${thThird}/supervisor`,
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-03' },
    });
    expect(assignThird.statusCode).toBe(200);
  });
});
