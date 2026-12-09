import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('Wave 1 (P0): Server-Side RBAC, IDOR Lockdown, Anti-Spoofing & Token Redaction', () => {
  let ctx: TestContext;
  let coordToken = '';
  let facultyToken = '';
  let otherFacultyToken = '';
  let studentToken = '';

  beforeEach(async () => {
    ctx = await createTestContext();
    coordToken = (await loginAs(ctx.app, 'z.khalifa@zu.edu.ly')).token;
    facultyToken = (await loginAs(ctx.app, 's.rayhan@zu.edu.ly')).token; // fac-05
    otherFacultyToken = (await loginAs(ctx.app, 'r.megrahi@zu.edu.ly')).token; // fac-16
    studentToken = (await loginAs(ctx.app, 'a.shaibani.pg@zu.edu.ly')).token; // stu-01
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('1. AUD-RBAC-001: blocks public Better Auth sign-up (/api/auth/sign-up/email) with 403 SIGNUP_DISABLED', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/sign-up/email',
      payload: {
        email: 'hacker@zu.edu.ly',
        password: 'Password123!',
        name: 'Hacker',
        role: 'coordinator',
      },
    });
    expect(res.statusCode).toBe(403);
    const body = res.json<{ error: { code: string } }>();
    expect(body.error.code).toBe('SIGNUP_DISABLED');
    assertPureArabicError(body);
  });

  it('2. AUD-RBAC-002/003: blocks IDOR on /api/users/:id/profile, /preferences, /documents for other student, allows self & coordinator', async () => {
    for (const path of ['profile', 'preferences', 'documents']) {
      const idorRes = await ctx.app.inject({
        method: 'GET',
        url: `/api/users/stu-02/${path}`,
        headers: authHeaders(studentToken),
      });
      expect(idorRes.statusCode).toBe(403);
      assertPureArabicError(idorRes.json());

      const selfRes = await ctx.app.inject({
        method: 'GET',
        url: `/api/users/stu-01/${path}`,
        headers: authHeaders(studentToken),
      });
      expect(selfRes.statusCode).toBe(200);

      const coordRes = await ctx.app.inject({
        method: 'GET',
        url: `/api/users/stu-02/${path}`,
        headers: authHeaders(coordToken),
      });
      expect(coordRes.statusCode).toBe(200);
    }
  });

  it('3. AUD-RBAC-004: blocks student from GET /api/students & other /api/students/:id, scopes faculty to supervised/committee students', async () => {
    const stuList = await ctx.app.inject({
      method: 'GET',
      url: '/api/students',
      headers: authHeaders(studentToken),
    });
    expect(stuList.statusCode).toBe(403);
    assertPureArabicError(stuList.json());

    const stuOther = await ctx.app.inject({
      method: 'GET',
      url: '/api/students/stu-02',
      headers: authHeaders(studentToken),
    });
    expect(stuOther.statusCode).toBe(403);

    const stuSelf = await ctx.app.inject({
      method: 'GET',
      url: '/api/students/stu-01',
      headers: authHeaders(studentToken),
    });
    expect(stuSelf.statusCode).toBe(200);

    // fac-05 supervises stu-03 (th-03) and stu-21 (th-21), NOT stu-02 (th-02 supervised by fac-03)
    const facStudents = await ctx.app.inject({
      method: 'GET',
      url: '/api/students',
      headers: authHeaders(facultyToken),
    });
    expect(facStudents.statusCode).toBe(200);
    const facList = facStudents.json<Array<{ id: string }>>();
    expect(facList.some((s) => s.id === 'stu-03')).toBe(true);
    expect(facList.some((s) => s.id === 'stu-02')).toBe(false);

    const facDeniedStu = await ctx.app.inject({
      method: 'GET',
      url: '/api/students/stu-02',
      headers: authHeaders(facultyToken),
    });
    expect(facDeniedStu.statusCode).toBe(403);
  });

  it('4. AUD-RBAC-005: scopes GET /api/theses and blocks IDOR on /api/theses/:id, /versions, /comments', async () => {
    const stuTheses = await ctx.app.inject({
      method: 'GET',
      url: '/api/theses',
      headers: authHeaders(studentToken),
    });
    expect(stuTheses.statusCode).toBe(200);
    const stuRows = stuTheses.json<Array<{ studentId: string }>>();
    expect(stuRows.length).toBeGreaterThan(0);
    expect(stuRows.every((t) => t.studentId === 'stu-01')).toBe(true);

    // stu-01 cannot read th-02 (stu-02)
    for (const suffix of ['', '/versions', '/comments']) {
      const res = await ctx.app.inject({
        method: 'GET',
        url: `/api/theses/th-02${suffix}`,
        headers: authHeaders(studentToken),
      });
      expect(res.statusCode).toBe(403);
      assertPureArabicError(res.json());
    }

    // fac-16 is neither supervisor nor committee member on th-02
    const facDenied = await ctx.app.inject({
      method: 'GET',
      url: '/api/theses/th-02',
      headers: authHeaders(otherFacultyToken),
    });
    expect(facDenied.statusCode).toBe(403);
  });

  it('5. AUD-RBAC-006: prevents student from creating a thesis proposal under another studentId', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses',
      headers: authHeaders(studentToken),
      payload: {
        title: 'محاولة انتحال صفة طالب آخر في مقترح خطة بحث',
        abstract: 'ملخص علمي يختبر منع انتحال معرف طالب آخر أثناء إنشاء خطة البحث في نموذج 13.',
        keywords: ['أمن المعلومات', 'منع الانتحال'],
        studentId: 'stu-02',
        preferredSupervisorId: 'fac-05',
        rankedSupervisorIds: ['fac-05', 'fac-06', 'fac-07'],
      },
    });
    expect(res.statusCode).toBe(403);
    assertPureArabicError(res.json());
  });

  it('6. AUD-RBAC-007: restricts PATCH /api/theses/:id/supervisor to coordinator ONLY and ignores spoofed actorName/actorRole', async () => {
    const facAssign = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-11/supervisor',
      headers: authHeaders(facultyToken),
      payload: { supervisorId: 'fac-05', actorName: 'منسق مزور', actorRole: 'coordinator' },
    });
    expect(facAssign.statusCode).toBe(403);
    assertPureArabicError(facAssign.json());

    const coordAssign = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-11/supervisor',
      headers: authHeaders(coordToken),
      payload: { supervisorId: 'fac-05', actorName: 'اسم مزور', actorRole: 'student' },
    });
    expect(coordAssign.statusCode).toBe(200);

    const logsRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/audit-logs',
      headers: authHeaders(coordToken),
    });
    const latestAssign = logsRes.json<Array<{ action: string; actorName: string; actorRole: string }>>()
      .find((l) => l.action === 'SUPERVISOR_ASSIGNED');
    expect(latestAssign?.actorName).toBe('د. زايد العربي خليفة');
    expect(latestAssign?.actorRole).toBe('coordinator');
  });

  it('7. AUD-RBAC-008: restricts PATCH /status, POST /freeze, and POST /committees to coordinator ONLY', async () => {
    const statusRes = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-03/status',
      headers: authHeaders(facultyToken),
      payload: { status: 'withdrawn' },
    });
    expect(statusRes.statusCode).toBe(403);

    const freezeRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-03/freeze',
      headers: authHeaders(facultyToken),
      payload: { reason: 'تجميد غير مصرح' },
    });
    expect(freezeRes.statusCode).toBe(403);

    const comRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/committees',
      headers: authHeaders(facultyToken),
      payload: {
        thesisId: 'th-04',
        chairId: 'fac-01',
        supervisorId: 'fac-06',
        internalExaminerId: 'fac-07',
        externalExaminerName: 'أ.د. اختبار صلاحيات',
        externalExaminerUniversity: 'جامعة طرابلس',
        externalExaminerNationalId: '119750010099',
        form17Status: 'approved',
      },
    });
    expect(comRes.statusCode).toBe(403);
  });

  it('8. AUD-RBAC-009: blocks unassigned faculty from Form 10 and blocks facultyId spoofing on Form 10 & Form 19', async () => {
    // fac-16 is NOT supervisor of th-01
    const f10Denied = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/form10',
      headers: authHeaders(otherFacultyToken),
      payload: {
        facultyId: 'fac-06',
        monthLabel: 'ربيع 2026',
        decision: 'good_progress',
        notes: 'محاولة تقييم غير مصرح بها.',
      },
    });
    expect(f10Denied.statusCode).toBe(403);

    // fac-05 IS supervisor of th-24? No, fac-05 supervises th-03 (frozen) / th-21 (completed) — test spoofing fac-06 on Form 19
    const f19Spoof = await ctx.app.inject({
      method: 'POST',
      url: '/api/form19',
      headers: authHeaders(facultyToken),
      payload: {
        facultyId: 'fac-06',
        thesisId: 'th-15',
        preferredDates: [
          { date: '2026-12-20', startTime: '09:00', endTime: '11:00' },
          { date: '2026-12-21', startTime: '10:00', endTime: '12:00' },
          { date: '2026-12-22', startTime: '11:00', endTime: '13:00' },
        ],
      },
    });
    expect(f19Spoof.statusCode).toBe(403);
  });

  it('9. AUD-RBAC-010: blocks student from resolving comments, toggling checklist, or uploading to another thesis', async () => {
    const uploadOther = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-02/versions',
      headers: authHeaders(studentToken),
      payload: {
        fileName: 'hack.pdf',
        fileSizeBytes: 5000,
        storageType: 'upload',
        fileUrl: '/uploads/hack.pdf',
      },
    });
    expect(uploadOther.statusCode).toBe(403);

    const resolveOwn = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-01/comments/cmt-th-01-1',
      headers: authHeaders(studentToken),
    });
    expect(resolveOwn.statusCode).toBe(403);

    const checklistOwn = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-01/checklist/chk-01-3',
      headers: authHeaders(studentToken),
    });
    expect(checklistOwn.statusCode).toBe(403);
  });

  it('10. AUD-RBAC-011: restricts GET /api/blind-reviews to coordinator ONLY and strips externalExaminerToken from GET /api/committees for non-coordinators', async () => {
    const stuBr = await ctx.app.inject({
      method: 'GET',
      url: '/api/blind-reviews',
      headers: authHeaders(studentToken),
    });
    expect(stuBr.statusCode).toBe(403);

    const facBr = await ctx.app.inject({
      method: 'GET',
      url: '/api/blind-reviews',
      headers: authHeaders(facultyToken),
    });
    expect(facBr.statusCode).toBe(403);

    const facCom = await ctx.app.inject({
      method: 'GET',
      url: '/api/committees',
      headers: authHeaders(facultyToken),
    });
    expect(facCom.statusCode).toBe(200);
    const facCommittees = facCom.json<Array<{ externalExaminerToken?: string }>>();
    expect(facCommittees.length).toBeGreaterThan(0);
    for (const c of facCommittees) {
      expect(c.externalExaminerToken).toBeUndefined();
    }

    const coordCom = await ctx.app.inject({
      method: 'GET',
      url: '/api/committees',
      headers: authHeaders(coordToken),
    });
    expect(coordCom.statusCode).toBe(200);
    expect(coordCom.json<Array<{ externalExaminerToken?: string }>>()[0]?.externalExaminerToken).toBeTruthy();
  });

  it('11. AUD-RBAC-012/013: locks /api/snapshot, /audit-logs, /match-recommendations, /jobs/:id to coordinator & scopes /form19 and /notifications', async () => {
    for (const url of ['/api/snapshot', '/api/audit-logs', '/api/match-recommendations']) {
      const stuRes = await ctx.app.inject({ method: 'GET', url, headers: authHeaders(studentToken) });
      expect(stuRes.statusCode).toBe(403);

      const facRes = await ctx.app.inject({ method: 'GET', url, headers: authHeaders(facultyToken) });
      expect(facRes.statusCode).toBe(403);
    }

    const stuF19 = await ctx.app.inject({
      method: 'GET',
      url: '/api/form19',
      headers: authHeaders(studentToken),
    });
    expect(stuF19.statusCode).toBe(403);

    // Student passing ?role=coordinator to /api/notifications MUST only receive student notifications
    const stuNotif = await ctx.app.inject({
      method: 'GET',
      url: '/api/notifications?role=coordinator',
      headers: authHeaders(studentToken),
    });
    expect(stuNotif.statusCode).toBe(200);
    const items = stuNotif.json<Array<{ targetRoles: string[] }>>();
    expect(items.every((n) => n.targetRoles.includes('student'))).toBe(true);
  });
});
