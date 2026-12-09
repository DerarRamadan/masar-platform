import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import type { AsyncJob, FacultyMember, MatchRecommendation } from '../../src/domain/schemas';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('5. Scheduling Conflict Detection & Real Async Jobs (202 Accepted)', () => {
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

  it('rejects hard room overlap AND committee-member overlap with 409 Arabic error', async () => {
    // Schedule first valid session for com-02 (chair: fac-05, sup: fac-07, int: fac-23) in room-01
    const first = await ctx.app.inject({
      method: 'POST',
      url: '/api/defense-sessions',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-16',
        roomId: 'room-01',
        committeeId: 'com-02',
        date: '2026-12-30',
        startTime: '10:00',
        endTime: '12:00',
        status: 'confirmed',
      },
    });
    expect(first.statusCode).toBe(201);

    // 1. Hard Room Conflict: different committee (com-01) in SAME room-01 at overlapping time 11:00-13:00
    const roomConflict = await ctx.app.inject({
      method: 'POST',
      url: '/api/defense-sessions',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-15',
        roomId: 'room-01',
        committeeId: 'com-01',
        date: '2026-12-30',
        startTime: '11:00',
        endTime: '13:00',
        status: 'proposed',
      },
    });
    expect(roomConflict.statusCode).toBe(409);
    const roomBody = roomConflict.json<{ error: { code: string; message: string } }>();
    expect(roomBody.error.code).toBe('SCHEDULE_CONFLICT');
    assertPureArabicError(roomBody);

    // 2. Hard Committee Member Overlap: submit blind review on active th-04 and create committee with fac-05 (chair of com-02!) in DIFFERENT room-02 at 10:30-12:30
    await ctx.app.inject({
      method: 'POST',
      url: '/api/external/blind-review/blind-tok-2026-01',
      payload: {
        recommendation: 'accept_as_is',
        comments: 'تقرير مقبول لإعداد لجنة المناقشة واختبار تعارض الأعضاء.',
      },
    });
    const com04Res = await ctx.app.inject({
      method: 'POST',
      url: '/api/committees',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-04',
        chairId: 'fac-05',
        supervisorId: 'fac-06',
        internalExaminerId: 'fac-08',
        externalExaminerName: 'أ.د. اختبار تعارض',
        externalExaminerUniversity: 'جامعة مصراتة',
        externalExaminerNationalId: '119750010077',
        form17Status: 'approved',
      },
    });
    expect(com04Res.statusCode).toBe(201);
    const com04Id = com04Res.json<{ id: string }>().id;

    const memberConflict = await ctx.app.inject({
      method: 'POST',
      url: '/api/defense-sessions',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-04',
        roomId: 'room-02',
        committeeId: com04Id,
        date: '2026-12-30',
        startTime: '10:30',
        endTime: '12:30',
        status: 'confirmed',
      },
    });
    expect(memberConflict.statusCode).toBe(409);
    const memberBody = memberConflict.json<{ error: { code: string; message: string } }>();
    expect(memberBody.error.code).toBe('SCHEDULE_CONFLICT');
    assertPureArabicError(memberBody);
  });

  it('POST /api/matching/run returns 202 with jobId, completes, and respects 7/7 cap', async () => {
    const startRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/matching/run',
      headers: authHeaders(coordToken),
      payload: {},
    });
    expect(startRes.statusCode).toBe(202);
    const started = startRes.json<AsyncJob>();
    expect(started.jobId).toBeTruthy();

    // Wait microtask tick and poll /api/jobs/:id
    await new Promise((r) => setTimeout(r, 20));

    const pollRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/jobs/${started.jobId}`,
      headers: authHeaders(coordToken),
    });
    expect(pollRes.statusCode).toBe(200);
    const polled = pollRes.json<AsyncJob>();
    expect(polled.status).toBe('completed');
    expect(polled.progress).toBe(100);

    // Verify ZERO recommended supervisors exceed or sit at 7/7 cap
    const recsRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/match-recommendations',
      headers: authHeaders(coordToken),
    });
    const facRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/faculty',
      headers: authHeaders(coordToken),
    });
    const recs = recsRes.json<MatchRecommendation[]>();
    const facMap = new Map(facRes.json<FacultyMember[]>().map((f) => [f.id, f]));
    expect(recs.length).toBeGreaterThan(0);

    for (const r of recs) {
      const f = facMap.get(r.facultyId);
      if (f) {
        expect(f.localActiveCount + f.externalActiveCount).toBeLessThan(7);
      }
    }
  });

  it('POST /api/scheduling/run returns 202 and completes conflict-free', async () => {
    const startRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/scheduling/run',
      headers: authHeaders(coordToken),
      payload: {},
    });
    expect(startRes.statusCode).toBe(202);
    const started = startRes.json<AsyncJob>();
    await new Promise((r) => setTimeout(r, 20));

    const pollRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/jobs/${started.jobId}`,
      headers: authHeaders(coordToken),
    });
    expect(pollRes.statusCode).toBe(200);
    expect(pollRes.json<AsyncJob>().status).toBe('completed');
  });
});
