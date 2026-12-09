import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { computeThesisDelayDays } from '../../src/domain/rules';
import type { Thesis } from '../../src/domain/schemas';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('4. Form 6 Freeze Regulation & Form 19 External Examiner Flow', () => {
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

  it('pauses delay counter when frozen and rejects a 3rd freeze semester with 409 Arabic error', async () => {
    // 1st freeze on active thesis th-01
    const freeze1 = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/freeze',
      headers: authHeaders(coordToken),
      payload: { reason: 'ظروف صحية موثقة — الفصل الأول' },
    });
    expect(freeze1.statusCode).toBe(200);
    const thFrozen = freeze1.json<Thesis & { frozenSemesters: number }>();
    expect(thFrozen.form6Freeze.isFrozen).toBe(true);
    expect(thFrozen.frozenSemesters).toBe(1);

    // Delay calculation stays paused regardless of future date
    const nowMetrics = computeThesisDelayDays(thFrozen, new Date('2026-12-05T00:00:00Z'));
    const futureMetrics = computeThesisDelayDays(thFrozen, new Date('2027-06-05T00:00:00Z'));
    expect(nowMetrics.isPausedByForm6).toBe(true);
    expect(futureMetrics.delayDays).toBe(nowMetrics.delayDays);

    // Unfreeze after 1st semester
    const unfreeze1 = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/freeze',
      headers: authHeaders(coordToken),
      payload: {},
    });
    expect(unfreeze1.statusCode).toBe(200);

    // 2nd freeze semester allowed
    const freeze2 = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/freeze',
      headers: authHeaders(coordToken),
      payload: { reason: 'إيقاف قيد للفصل الثاني' },
    });
    expect(freeze2.statusCode).toBe(200);
    expect(freeze2.json<{ frozenSemesters: number }>().frozenSemesters).toBe(2);

    // Unfreeze after 2nd semester
    const unfreeze2 = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/freeze',
      headers: authHeaders(coordToken),
      payload: {},
    });
    expect(unfreeze2.statusCode).toBe(200);

    // 3rd freeze semester MUST be rejected with 409 FREEZE_LIMIT_REACHED
    const freeze3 = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/freeze',
      headers: authHeaders(coordToken),
      payload: { reason: 'محاولة تجميد فصل ثالث' },
    });
    expect(freeze3.statusCode).toBe(409);
    const body = freeze3.json<{ error: { code: string; message: string } }>();
    expect(body.error.code).toBe('FREEZE_LIMIT_REACHED');
    assertPureArabicError(body);
  });

  it('opens exam-tok-2026-02 in pending Form 19 state and allows submit + subsequent edit before defense confirmation', async () => {
    const initial = await ctx.app.inject({
      method: 'GET',
      url: '/api/external/examiner/exam-tok-2026-02',
    });
    expect(initial.statusCode).toBe(200);
    expect(initial.json<{ committee: { externalExaminerStatus: string } }>().committee.externalExaminerStatus).toBe('pending');

    // Initial Form 19 submission with 3 proposed dates
    const submitRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/external/examiner/exam-tok-2026-02',
      payload: {
        status: 'confirmed',
        preferredDates: [
          { date: '2026-12-20', startTime: '09:30', endTime: '11:30' },
          { date: '2026-12-22', startTime: '10:00', endTime: '12:00' },
          { date: '2026-12-24', startTime: '11:00', endTime: '13:00' },
        ],
        notes: 'أؤكد الحضور والمشاركة في مناقشة الرسالة وفق المواعيد المقترحة.',
      },
    });
    expect(submitRes.statusCode).toBe(200);
    const submitted = submitRes.json<{
      committee: { externalExaminerStatus: string; externalExaminerNotes: string };
      preferredDates: Array<{ date: string }>;
    }>();
    expect(submitted.committee.externalExaminerStatus).toBe('confirmed');
    expect(submitted.preferredDates).toHaveLength(3);

    // Later EDIT of Form 19 proposed dates & notes
    const editRes = await ctx.app.inject({
      method: 'PUT',
      url: '/api/external/examiner/exam-tok-2026-02',
      payload: {
        status: 'confirmed',
        preferredDates: [
          { date: '2026-12-27', startTime: '10:00', endTime: '12:00' },
          { date: '2026-12-28', startTime: '11:00', endTime: '13:00' },
          { date: '2026-12-29', startTime: '12:00', endTime: '14:00' },
        ],
        notes: 'تم تعديل المواعيد المقترحة لتتوافق مع جدول جامعة طرابلس.',
      },
    });
    expect(editRes.statusCode).toBe(200);
    const edited = editRes.json<{
      committee: { externalExaminerPreferredDate: string; externalExaminerNotes: string };
      preferredDates: Array<{ date: string }>;
    }>();
    expect(edited.committee.externalExaminerPreferredDate).toBe('2026-12-27');
    expect(edited.preferredDates[0]?.date).toBe('2026-12-27');
    expect(edited.committee.externalExaminerNotes).toContain('تم تعديل المواعيد');
  });
});
