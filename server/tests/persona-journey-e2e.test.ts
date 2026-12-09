import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { computeThesisDelayDays } from '../../src/domain/rules';
import type {
  AsyncJob,
  AuditLogEntry,
  DefenseCommittee,
  DefenseScheduleSlot,
  FacultyMember,
  MatchRecommendation,
  Thesis,
  ThesisComment,
  ThesisVersion,
} from '../../src/domain/schemas';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('Cross-Persona End-to-End Lifecycle (7 Acts against Live Fastify + Better Auth + SQLite)', () => {
  let ctx: TestContext;
  let studentToken = '';
  let coordToken = '';
  let facultyToken = '';

  let createdThesisId = '';
  let version1Id = '';
  let comment1Id = '';
  let createdCommitteeId = '';
  let createdExaminerToken = '';

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  it('Act 1 — Student logs in, inspects 7/7 faculty lock, submits Form 13 proposal + uploads v1', async () => {
    const auth = await loginAs(ctx.app, 'a.rayhan.pg@zu.edu.ly'); // stu-21 (previous thesis completed)
    studentToken = auth.token;

    const facRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/faculty',
      headers: authHeaders(studentToken),
    });
    expect(facRes.statusCode).toBe(200);
    const faculty = facRes.json<FacultyMember[]>();
    const fullCapSupervisor = faculty.find((f) => f.id === 'fac-02');
    expect(fullCapSupervisor).toBeDefined();
    expect(fullCapSupervisor!.localActiveCount + fullCapSupervisor!.externalActiveCount).toBe(7);
    expect(fullCapSupervisor!.isAvailableForNew).toBe(false);

    const propRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses',
      headers: authHeaders(studentToken),
      payload: {
        title: 'منصة ذكية لتحليل جودة البرمجيات باستخدام التعلم العميق — رحلة طارق',
        abstract:
          'تهدف هذه الرسالة إلى تصميم وتقييم نموذج تعلم عميق لاكتشاف العيوب البرمجية مبكراً في مشاريع التخرج.',
        keywords: ['هندسة البرمجيات', 'التعلم العميق', 'جودة البرمجيات'],
        studentId: 'stu-21',
        preferredSupervisorId: 'fac-05',
        rankedSupervisorIds: ['fac-05', 'fac-06', 'fac-07'],
      },
    });
    expect(propRes.statusCode).toBe(201);
    const createdThesis = propRes.json<Thesis>();
    createdThesisId = createdThesis.id;
    expect(createdThesis.stage).toBe('proposal_form3');

    const v1Res = await ctx.app.inject({
      method: 'POST',
      url: `/api/theses/${createdThesisId}/versions`,
      headers: authHeaders(studentToken),
      payload: {
        fileName: 'tariq-proposal-v1.pdf',
        fileSizeBytes: 1_540_000,
        storageType: 'upload',
        fileUrl: '/uploads/tariq-proposal-v1.pdf',
      },
    });
    expect(v1Res.statusCode).toBe(201);
    const v1 = v1Res.json<ThesisVersion>();
    version1Id = v1.id;
    expect(v1.versionNumber).toBe(1);
    expect(v1.fileName).toBe('tariq-proposal-v1.pdf');
  });

  it('Act 2 — Coordinator sees student thesis, runs Smart Matching (202+poll), gets 409 on 7/7, assigns fac-05 (+1/7)', async () => {
    const auth = await loginAs(ctx.app, 'z.khalifa@zu.edu.ly');
    coordToken = auth.token;

    const listRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/theses',
      headers: authHeaders(coordToken),
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json<Thesis[]>().some((t) => t.id === createdThesisId)).toBe(true);

    // Run Smart Matching async job (202) and poll /api/jobs/:id
    const jobRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/matching/run',
      headers: authHeaders(coordToken),
      payload: { thesisId: createdThesisId },
    });
    expect(jobRes.statusCode).toBe(202);
    const job = jobRes.json<AsyncJob>();

    let completedJob: AsyncJob | null = null;
    for (let i = 0; i < 15; i += 1) {
      await new Promise((r) => setTimeout(r, 25));
      const poll = await ctx.app.inject({
        method: 'GET',
        url: `/api/jobs/${job.jobId}`,
        headers: authHeaders(coordToken),
      });
      expect(poll.statusCode).toBe(200);
      const polled = poll.json<AsyncJob>();
      if (polled.status === 'completed') {
        completedJob = polled;
        break;
      }
    }
    expect(completedJob?.status).toBe('completed');

    // Verify 7/7 faculty (fac-02, fac-04) are excluded from recommendations
    const recRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/match-recommendations?thesisId=${createdThesisId}`,
      headers: authHeaders(coordToken),
    });
    expect(recRes.statusCode).toBe(200);
    const recs = recRes.json<MatchRecommendation[]>();
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.some((r) => r.facultyId === 'fac-02')).toBe(false);
    expect(recs.some((r) => r.facultyId === 'fac-04')).toBe(false);

    // Attempting to assign a 7/7 supervisor MUST fail with 409 Arabic error
    const failAssign = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${createdThesisId}/supervisor`,
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-02' },
    });
    expect(failAssign.statusCode).toBe(409);
    assertPureArabicError(failAssign.json());

    // Record fac-05 baseline load, then assign fac-05
    const beforeFacRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/faculty/fac-05',
      headers: authHeaders(coordToken),
    });
    const beforeLoad =
      beforeFacRes.json<FacultyMember>().localActiveCount +
      beforeFacRes.json<FacultyMember>().externalActiveCount;

    const okAssign = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${createdThesisId}/supervisor`,
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-05' },
    });
    expect(okAssign.statusCode).toBe(200);
    expect(okAssign.json<Thesis>().supervisorId).toBe('fac-05');

    const afterFacRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/faculty/fac-05',
      headers: authHeaders(coordToken),
    });
    const afterLoad =
      afterFacRes.json<FacultyMember>().localActiveCount +
      afterFacRes.json<FacultyMember>().externalActiveCount;
    expect(afterLoad).toBe(beforeLoad + 1);
  });

  it('Act 3 — Faculty (fac-05) sees assigned thesis, reads v1, posts page comment + submits Form 10 quarterly eval', async () => {
    const auth = await loginAs(ctx.app, 's.rayhan@zu.edu.ly');
    facultyToken = auth.token;

    const thesisRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/theses/${createdThesisId}`,
      headers: authHeaders(facultyToken),
    });
    expect(thesisRes.statusCode).toBe(200);
    expect(thesisRes.json<Thesis>().supervisorId).toBe('fac-05');

    const verListRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/theses/${createdThesisId}/versions`,
      headers: authHeaders(facultyToken),
    });
    expect(verListRes.statusCode).toBe(200);
    const versions = verListRes.json<ThesisVersion[]>();
    expect(versions.length).toBe(1);
    expect(versions[0]?.id).toBe(version1Id);

    const cmtRes = await ctx.app.inject({
      method: 'POST',
      url: `/api/theses/${createdThesisId}/comments`,
      headers: authHeaders(facultyToken),
      payload: {
        versionId: version1Id,
        pageRef: 'ص 12',
        body: 'يرجى توضيح معايير اختيار مجموعة البيانات المرجعية في الفصل الثاني.',
      },
    });
    expect(cmtRes.statusCode).toBe(201);
    const cmt = cmtRes.json<ThesisComment>();
    comment1Id = cmt.id;
    expect(cmt.pageRef).toBe('ص 12');

    const f10Res = await ctx.app.inject({
      method: 'POST',
      url: `/api/theses/${createdThesisId}/form10`,
      headers: authHeaders(facultyToken),
      payload: {
        facultyId: 'fac-05',
        monthLabel: 'الفصل الأول 2026',
        decision: 'excellent_progress',
        notes: 'تقدم ممتاز في مراجعة الأدبيات وبناء النموذج الأولي.',
      },
    });
    expect(f10Res.statusCode).toBe(201);
  });

  it('Act 4 — Student reads supervisor comment & Form 10, resolves comment, uploads v2, and verifies v1 + v2 persist', async () => {
    const thesisRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/theses/${createdThesisId}`,
      headers: authHeaders(studentToken),
    });
    expect(thesisRes.statusCode).toBe(200);
    expect(thesisRes.json<Thesis>().form10History.length).toBeGreaterThanOrEqual(1);

    const cmtListRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/theses/${createdThesisId}/comments`,
      headers: authHeaders(studentToken),
    });
    expect(cmtListRes.statusCode).toBe(200);
    expect(cmtListRes.json<ThesisComment[]>().some((c) => c.id === comment1Id)).toBe(true);

    const resolveDenied = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${createdThesisId}/comments/${comment1Id}`,
      headers: authHeaders(studentToken),
    });
    expect(resolveDenied.statusCode).toBe(403);

    const resolveRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/theses/${createdThesisId}/comments/${comment1Id}`,
      headers: authHeaders(facultyToken),
    });
    expect(resolveRes.statusCode).toBe(200);
    expect(resolveRes.json<ThesisComment>().status).toBe('resolved');

    const v2Res = await ctx.app.inject({
      method: 'POST',
      url: `/api/theses/${createdThesisId}/versions`,
      headers: authHeaders(studentToken),
      payload: {
        fileName: 'tariq-revised-v2.pdf',
        fileSizeBytes: 2_120_000,
        storageType: 'upload',
        fileUrl: '/uploads/tariq-revised-v2.pdf',
      },
    });
    expect(v2Res.statusCode).toBe(201);
    expect(v2Res.json<ThesisVersion>().versionNumber).toBe(2);

    const verListRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/theses/${createdThesisId}/versions`,
      headers: authHeaders(studentToken),
    });
    expect(verListRes.statusCode).toBe(200);
    const allVersions = verListRes.json<ThesisVersion[]>();
    expect(allVersions.map((v) => v.versionNumber)).toEqual([1, 2]);
  });

  it('Act 5 — Blind Reviewer (Zero-Login Form 23) sees 0 PII, submits recommendation, Coordinator sees live audit log', async () => {
    const getRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/external/blind-review/blind-tok-2026-01',
    });
    expect(getRes.statusCode).toBe(200);
    const rawJson = getRes.body;
    expect(rawJson).not.toContain('studentName');
    expect(rawJson).not.toContain('studentId');
    expect(rawJson).not.toContain('supervisorName');

    const postRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/external/blind-review/blind-tok-2026-01',
      payload: {
        recommendation: 'accept_minor_revisions',
        comments: 'الرسالة متينة علمياً وتستحق الإجازة بعد تعديل الجداول الإحصائية.',
      },
    });
    expect(postRes.statusCode).toBe(200);
    expect(postRes.json<{ status: string }>().status).toBe('submitted');

    const auditRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/audit-logs',
      headers: authHeaders(coordToken),
    });
    expect(auditRes.statusCode).toBe(200);
    const logs = auditRes.json<AuditLogEntry[]>();
    expect(logs.some((l) => l.action === 'BLIND_REVIEW_SUBMITTED')).toBe(true);
  });

  it('Act 6 — Coordinator issues & completes Form 23, creates Form 17, External Examiner POST+PUT dates, 409 conflict then 201 booking, Student sees slot', async () => {
    const issueBr = await ctx.app.inject({
      method: 'POST',
      url: `/api/theses/${createdThesisId}/blind-reviews`,
      headers: authHeaders(coordToken),
      payload: { reviewerAlias: 'محكم سري — رحلة طارق' },
    });
    expect(issueBr.statusCode).toBe(201);
    const issuedBrToken = issueBr.json<{ token: string }>().token;
    const submitBr = await ctx.app.inject({
      method: 'POST',
      url: `/api/external/blind-review/${issuedBrToken}`,
      payload: {
        recommendation: 'accept_minor_revisions',
        comments: 'تقرير التحكيم السري للرسالة: منهجية رصينة وتستحق المناقشة.',
      },
    });
    expect(submitBr.statusCode).toBe(200);

    const comRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/committees',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: createdThesisId,
        chairId: 'fac-01',
        supervisorId: 'fac-05',
        internalExaminerId: 'fac-06',
        externalExaminerName: 'أ.د. عبد السلام المصراتي',
        externalExaminerUniversity: 'جامعة طرابلس',
        externalExaminerNationalId: '119750010099',
        form17Status: 'approved',
      },
    });
    expect(comRes.statusCode).toBe(201);
    const com = comRes.json<DefenseCommittee>();
    createdCommitteeId = com.id;
    createdExaminerToken = com.externalExaminerToken;

    // External Examiner submits 3 dates (POST) then edits (PUT)
    const exPost = await ctx.app.inject({
      method: 'POST',
      url: `/api/external/examiner/${createdExaminerToken}`,
      payload: {
        status: 'submitted',
        preferredDates: [
          { date: '2026-12-27', startTime: '09:00', endTime: '11:00' },
          { date: '2026-12-28', startTime: '11:30', endTime: '13:30' },
          { date: '2026-12-30', startTime: '10:00', endTime: '12:00' },
        ],
        notes: 'موافق على الموعد الأول صباحاً.',
      },
    });
    expect(exPost.statusCode).toBe(200);

    const exPut = await ctx.app.inject({
      method: 'PUT',
      url: `/api/external/examiner/${createdExaminerToken}`,
      payload: {
        status: 'confirmed',
        preferredDates: [
          { date: '2026-12-29', startTime: '10:00', endTime: '12:00' },
          { date: '2026-12-30', startTime: '11:00', endTime: '13:00' },
          { date: '2026-12-31', startTime: '09:00', endTime: '11:00' },
        ],
        notes: 'تحديث الموعد المفضل إلى 29 ديسمبر.',
      },
    });
    expect(exPut.statusCode).toBe(200);

    // Book valid slot first
    const validBooking = await ctx.app.inject({
      method: 'POST',
      url: '/api/defense-sessions',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: createdThesisId,
        roomId: 'room-01',
        committeeId: createdCommitteeId,
        date: '2026-12-29',
        startTime: '10:00',
        endTime: '12:00',
        status: 'confirmed',
      },
    });
    expect(validBooking.statusCode).toBe(201);

    // Overlapping booking in same room MUST fail with 409 SCHEDULE_CONFLICT
    const conflictBooking = await ctx.app.inject({
      method: 'POST',
      url: '/api/defense-sessions',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-16',
        roomId: 'room-01',
        committeeId: 'com-02',
        date: '2026-12-29',
        startTime: '10:30',
        endTime: '12:30',
        status: 'confirmed',
      },
    });
    expect(conflictBooking.statusCode).toBe(409);
    expect(conflictBooking.json<{ error: { code: string } }>().error.code).toBe('SCHEDULE_CONFLICT');
    assertPureArabicError(conflictBooking.json());

    // Student reads schedule slots & sees confirmed defense
    const stuSlotsRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/schedule-slots',
      headers: authHeaders(studentToken),
    });
    expect(stuSlotsRes.statusCode).toBe(200);
    const matchingSlot = stuSlotsRes
      .json<DefenseScheduleSlot[]>()
      .find((s) => s.thesisId === createdThesisId);
    expect(matchingSlot).toBeDefined();
    expect(matchingSlot!.roomId).toBe('room-01');
    expect(matchingSlot!.status).toBe('confirmed');
  });

  it('Act 7 — Edge Case (Form 6 Freeze): Student sees paused delay counter and 3rd freeze fails with 409 FREEZE_LIMIT_REACHED', async () => {
    const f1 = await ctx.app.inject({
      method: 'POST',
      url: `/api/theses/${createdThesisId}/freeze`,
      headers: authHeaders(coordToken),
      payload: { reason: 'إيقاف قيد للفصل الأول' },
    });
    expect(f1.statusCode).toBe(200);

    const stuThesis = await ctx.app.inject({
      method: 'GET',
      url: `/api/theses/${createdThesisId}`,
      headers: authHeaders(studentToken),
    });
    expect(stuThesis.statusCode).toBe(200);
    const delay = computeThesisDelayDays(stuThesis.json<Thesis>(), new Date('2027-06-01T00:00:00Z'));
    expect(delay.isPausedByForm6).toBe(true);

    // Unfreeze 1 -> Freeze 2 -> Unfreeze 2 -> Freeze 3 (409)
    await ctx.app.inject({ method: 'POST', url: `/api/theses/${createdThesisId}/freeze`, headers: authHeaders(coordToken), payload: {} });
    const f2 = await ctx.app.inject({ method: 'POST', url: `/api/theses/${createdThesisId}/freeze`, headers: authHeaders(coordToken), payload: { reason: 'الفصل الثاني' } });
    expect(f2.statusCode).toBe(200);
    await ctx.app.inject({ method: 'POST', url: `/api/theses/${createdThesisId}/freeze`, headers: authHeaders(coordToken), payload: {} });

    const f3 = await ctx.app.inject({
      method: 'POST',
      url: `/api/theses/${createdThesisId}/freeze`,
      headers: authHeaders(coordToken),
      payload: { reason: 'محاولة فصل ثالث' },
    });
    expect(f3.statusCode).toBe(409);
    expect(f3.json<{ error: { code: string } }>().error.code).toBe('FREEZE_LIMIT_REACHED');
    assertPureArabicError(f3.json());
  });
});
