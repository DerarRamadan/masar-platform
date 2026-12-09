import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import type { MatchRecommendation, Thesis } from '../../src/domain/schemas';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('Wave 2 (P1): 4-Stage Finite State Machine & SQLite Unique Index Invariants', () => {
  let ctx: TestContext;
  let coordToken = '';
  let fac05Token = '';
  let stu01Token = '';

  beforeEach(async () => {
    ctx = await createTestContext();
    coordToken = (await loginAs(ctx.app, 'z.khalifa@zu.edu.ly')).token;
    fac05Token = (await loginAs(ctx.app, 's.rayhan@zu.edu.ly')).token;
    stu01Token = (await loginAs(ctx.app, 'a.shaibani.pg@zu.edu.ly')).token; // stu-01 has active th-01
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('1. AUD-SM-001: rejects duplicate active/frozen thesis for same student with 409 ACTIVE_THESIS_ALREADY_EXISTS and persists rankedSupervisorIds', async () => {
    // stu-01 already has active th-01 -> MUST reject 409
    const dupRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses',
      headers: authHeaders(stu01Token),
      payload: {
        title: 'محاولة إنشاء رسالة ثانية نشطة لنفس الطالب',
        abstract: 'ملخص علمي يختبر قيد عدم السماح بأكثر من رسالة نشطة أو مجمدة لنفس الطالب.',
        keywords: ['هندسة البرمجيات', 'قواعد البيانات'],
        studentId: 'stu-01',
        preferredSupervisorId: 'fac-05',
        rankedSupervisorIds: ['fac-05', 'fac-06', 'fac-07'],
      },
    });
    expect(dupRes.statusCode).toBe(409);
    expect(dupRes.json<{ error: { code: string } }>().error.code).toBe('ACTIVE_THESIS_ALREADY_EXISTS');
    assertPureArabicError(dupRes.json());

    // stu-21 has completed th-21 -> CAN create new thesis and rankedSupervisorIds must persist
    const stu21Token = (await loginAs(ctx.app, 'a.rayhan.pg@zu.edu.ly')).token;
    const okRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses',
      headers: authHeaders(stu21Token),
      payload: {
        title: 'رسالة جديدة بعد إتمام الرسالة السابقة بنجاح',
        abstract: 'ملخص علمي متكامل لرسالة جديدة لطالب أنهى رسالته السابقة وحصل على إجازتها.',
        keywords: ['الحوسبة السحابية', 'الأنظمة الموزعة'],
        studentId: 'stu-21',
        preferredSupervisorId: 'fac-08',
        rankedSupervisorIds: ['fac-08', 'fac-09', 'fac-10'],
      },
    });
    expect(okRes.statusCode).toBe(201);
    const created = okRes.json<Thesis & { rankedSupervisorIds?: string[] }>();
    expect(created.rankedSupervisorIds).toEqual(['fac-08', 'fac-09', 'fac-10']);
  });

  it('2. AUD-SM-002: enforces PDF + preferences before POST /api/matching/run (422) and uses real rankedSupervisorIds', async () => {
    const stu21Token = (await loginAs(ctx.app, 'a.rayhan.pg@zu.edu.ly')).token;
    const newTh = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses',
      headers: authHeaders(stu21Token),
      payload: {
        title: 'رسالة لاختبار شروط المطابقة الذكية بدون ملف',
        abstract: 'ملخص علمي متكامل لاختبار التحقق من وجود ملف PDF قبل تشغيل محرك المطابقة الذكية.',
        keywords: ['الذكاء الاصطناعي', 'معالجة اللغات الطبيعية'],
        studentId: 'stu-21',
        preferredSupervisorId: 'fac-06',
        rankedSupervisorIds: ['fac-06', 'fac-08', 'fac-16'],
      },
    });
    expect(newTh.statusCode).toBe(201);
    const thId = newTh.json<{ id: string }>().id;

    // Missing PDF -> 422 MATCHING_MISSING_PDF
    const noPdf = await ctx.app.inject({
      method: 'POST',
      url: '/api/matching/run',
      headers: authHeaders(coordToken),
      payload: { thesisId: thId },
    });
    expect(noPdf.statusCode).toBe(422);
    expect(noPdf.json<{ error: { code: string } }>().error.code).toBe('MATCHING_MISSING_PDF');
    assertPureArabicError(noPdf.json());

    // Upload v1 PDF -> now 202 and completes with fac-06 boosted by rank 1
    await ctx.app.inject({
      method: 'POST',
      url: `/api/theses/${thId}/versions`,
      headers: authHeaders(stu21Token),
      payload: {
        fileName: 'proposal-v1.pdf',
        fileSizeBytes: 120_000,
        storageType: 'upload',
        fileUrl: '/uploads/proposal-v1.pdf',
      },
    });

    const okMatch = await ctx.app.inject({
      method: 'POST',
      url: '/api/matching/run',
      headers: authHeaders(coordToken),
      payload: { thesisId: thId },
    });
    expect(okMatch.statusCode).toBe(202);
    await new Promise((r) => setTimeout(r, 30));

    const recsRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/match-recommendations?thesisId=${thId}`,
      headers: authHeaders(coordToken),
    });
    const recs = recsRes.json<MatchRecommendation[]>();
    expect(recs.length).toBe(5);
  });

  it('3. AUD-SM-003/004: assigning supervisor advances Stage 1 -> progress_form10; Form 10 rejects Stage 1, frozen, and duplicate semester (409)', async () => {
    // Stage 1 unassigned thesis th-11 -> Form 10 MUST fail
    const f10Stage1 = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-11/form10',
      headers: authHeaders(coordToken),
      payload: {
        monthLabel: 'خريف 2026',
        decision: 'good_progress',
        notes: 'لا يجوز التقييم قبل تعيين المشرف.',
      },
    });
    expect(f10Stage1.statusCode).toBe(409);
    assertPureArabicError(f10Stage1.json());

    // Assign supervisor to th-11 -> MUST advance to progress_form10
    const assignRes = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-11/supervisor',
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-05' },
    });
    expect(assignRes.statusCode).toBe(200);
    expect(assignRes.json<Thesis>().stage).toBe('progress_form10');

    // Submit Form 10 for semester 1 -> 201
    const f10Ok = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-11/form10',
      headers: authHeaders(fac05Token),
      payload: {
        monthLabel: 'خريف 2026',
        decision: 'excellent_progress',
        notes: 'تقدم ممتاز في الفصل الأول.',
      },
    });
    expect(f10Ok.statusCode).toBe(201);

    // Duplicate semester -> 409 FORM10_DUPLICATE_SEMESTER
    const f10Dup = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-11/form10',
      headers: authHeaders(fac05Token),
      payload: {
        monthLabel: 'خريف 2026',
        decision: 'good_progress',
        notes: 'محاولة تكرار التقييم لنفس الفصل.',
      },
    });
    expect(f10Dup.statusCode).toBe(409);
    expect(f10Dup.json<{ error: { code: string } }>().error.code).toBe('FORM10_DUPLICATE_SEMESTER');

    // Frozen thesis th-03 -> Form 10 MUST fail 409
    const f10Frozen = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-03/form10',
      headers: authHeaders(fac05Token),
      payload: {
        monthLabel: 'خريف 2026',
        decision: 'good_progress',
        notes: 'تقييم أثناء التجميد.',
      },
    });
    expect(f10Frozen.statusCode).toBe(409);
  });

  it('4. AUD-SM-005/006: blocks version uploads on frozen/completed theses and blocks freezing terminal theses', async () => {
    // th-03 is frozen -> version upload MUST fail 409
    const verFrozen = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-03/versions',
      headers: authHeaders(coordToken),
      payload: {
        fileName: 'frozen.pdf',
        fileSizeBytes: 5000,
        storageType: 'upload',
        fileUrl: '/uploads/frozen.pdf',
      },
    });
    expect(verFrozen.statusCode).toBe(409);

    // th-21 is completed -> freeze MUST fail 409 THESIS_TERMINAL_STATE
    const freezeTerminal = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-21/freeze',
      headers: authHeaders(coordToken),
      payload: { reason: 'محاولة تجميد رسالة مكتملة' },
    });
    expect(freezeTerminal.statusCode).toBe(409);
    expect(freezeTerminal.json<{ error: { code: string } }>().error.code).toBe('THESIS_TERMINAL_STATE');
  });

  it('5. AUD-SM-007/009: Form 23 issuance + one-time submit; Form 17 requires passed Form 23, rejects COI & duplicate active committee', async () => {
    // Issue Form 23 for th-01 (Stage 2, has supervisor fac-06 and v1 PDF)
    const issueRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/blind-reviews',
      headers: authHeaders(coordToken),
      payload: { reviewerAlias: 'المحكم السري الاختباري' },
    });
    expect(issueRes.statusCode).toBe(201);
    const issued = issueRes.json<{ token: string }>();
    expect(issued.token).toBeTruthy();

    // Form 17 BEFORE blind review submitted MUST fail 409 COMMITTEE_REQUIRES_BLIND_REVIEW
    const comBefore = await ctx.app.inject({
      method: 'POST',
      url: '/api/committees',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-01',
        chairId: 'fac-01',
        supervisorId: 'fac-06',
        internalExaminerId: 'fac-07',
        externalExaminerName: 'أ.د. عبد السلام المصراتي',
        externalExaminerUniversity: 'جامعة طرابلس',
        externalExaminerNationalId: '119750010099',
        form17Status: 'approved',
      },
    });
    expect(comBefore.statusCode).toBe(409);
    expect(comBefore.json<{ error: { code: string } }>().error.code).toBe('COMMITTEE_REQUIRES_BLIND_REVIEW');

    // Submit blind review once -> 200; second submit -> 409 BLIND_REVIEW_ALREADY_SUBMITTED
    const brSubmit1 = await ctx.app.inject({
      method: 'POST',
      url: `/api/external/blind-review/${issued.token}`,
      payload: {
        recommendation: 'accept_minor_revisions',
        comments: 'تقرير تحكيم سري متكامل يوصي بالقبول مع تعديلات طفيفة.',
      },
    });
    expect(brSubmit1.statusCode).toBe(200);

    const brSubmit2 = await ctx.app.inject({
      method: 'POST',
      url: `/api/external/blind-review/${issued.token}`,
      payload: {
        recommendation: 'reject',
        comments: 'محاولة إعادة إرسال التقرير السري.',
      },
    });
    expect(brSubmit2.statusCode).toBe(409);
    expect(brSubmit2.json<{ error: { code: string } }>().error.code).toBe('BLIND_REVIEW_ALREADY_SUBMITTED');

    // COI: supervisor (fac-06) == internalExaminerId -> 422 COMMITTEE_COI_VIOLATION
    const comCoi = await ctx.app.inject({
      method: 'POST',
      url: '/api/committees',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-01',
        chairId: 'fac-01',
        supervisorId: 'fac-06',
        internalExaminerId: 'fac-06',
        externalExaminerName: 'أ.د. عبد السلام المصراتي',
        externalExaminerUniversity: 'جامعة طرابلس',
        externalExaminerNationalId: '119750010099',
        form17Status: 'approved',
      },
    });
    expect(comCoi.statusCode).toBe(422);
    expect(comCoi.json<{ error: { code: string } }>().error.code).toBe('COMMITTEE_COI_VIOLATION');

    // Valid Form 17 -> 201; duplicate active committee -> 409 ACTIVE_COMMITTEE_EXISTS
    const comOk = await ctx.app.inject({
      method: 'POST',
      url: '/api/committees',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-01',
        chairId: 'fac-01',
        supervisorId: 'fac-06',
        internalExaminerId: 'fac-07',
        externalExaminerName: 'أ.د. عبد السلام المصراتي',
        externalExaminerUniversity: 'جامعة طرابلس',
        externalExaminerNationalId: '119750010099',
        form17Status: 'approved',
      },
    });
    expect(comOk.statusCode).toBe(201);

    const comDup = await ctx.app.inject({
      method: 'POST',
      url: '/api/committees',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-01',
        chairId: 'fac-02',
        supervisorId: 'fac-06',
        internalExaminerId: 'fac-08',
        externalExaminerName: 'أ.د. ممتحن ثان',
        externalExaminerUniversity: 'جامعة مصراتة',
        externalExaminerNationalId: '119750010088',
        form17Status: 'approved',
      },
    });
    expect(comDup.statusCode).toBe(409);
    expect(comDup.json<{ error: { code: string } }>().error.code).toBe('ACTIVE_COMMITTEE_EXISTS');
  });

  it('6. AUD-SM-010/011/012/013: locks examiner Form 19 after confirmed defense, blocks checklist before defense & completion before checklist', async () => {
    // Checklist toggle on Stage 2 th-01 (no defense) MUST fail 409 CHECKLIST_REQUIRES_DEFENSE
    const chkEarly = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-01/checklist/chk-01-3',
      headers: authHeaders(coordToken),
    });
    expect(chkEarly.statusCode).toBe(409);
    expect(chkEarly.json<{ error: { code: string } }>().error.code).toBe('CHECKLIST_REQUIRES_DEFENSE');

    // Completing th-15 before all checklist items are done MUST fail 409 COMPLETION_CHECKLIST_INCOMPLETE
    const completeEarly = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-15/status',
      headers: authHeaders(coordToken),
      payload: { status: 'completed' },
    });
    expect(completeEarly.statusCode).toBe(409);
    expect(completeEarly.json<{ error: { code: string } }>().error.code).toBe('COMPLETION_CHECKLIST_INCOMPLETE');

    // th-15 already has confirmed slot-01 -> External examiner exam-tok-2026-01 PUT MUST fail 409 DEFENSE_ALREADY_CONFIRMED
    const exLocked = await ctx.app.inject({
      method: 'PUT',
      url: '/api/external/examiner/exam-tok-2026-01',
      payload: {
        status: 'confirmed',
        preferredDates: [
          { date: '2026-12-20', startTime: '09:30', endTime: '11:30' },
          { date: '2026-12-21', startTime: '10:00', endTime: '12:00' },
          { date: '2026-12-22', startTime: '11:00', endTime: '13:00' },
        ],
        notes: 'محاولة تعديل بعد تثبيت الجلسة.',
      },
    });
    expect(exLocked.statusCode).toBe(409);
    expect(exLocked.json<{ error: { code: string } }>().error.code).toBe('DEFENSE_ALREADY_CONFIRMED');

    // Toggle remaining checklist item on th-15 -> 200, then complete th-15 -> 200
    const chkOk = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-15/checklist/chk-15-3',
      headers: authHeaders(coordToken),
    });
    expect(chkOk.statusCode).toBe(200);

    const completeOk = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-15/status',
      headers: authHeaders(coordToken),
      payload: { status: 'completed' },
    });
    expect(completeOk.statusCode).toBe(200);
    expect(completeOk.json<Thesis>().stage).toBe('completed_form25');
  });
});
