import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('2. Shared Zod Validation & 100% Arabic Error Edge Cases', () => {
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

  it('rejects empty and whitespace-only inputs with 400 Arabic fieldErrors', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses',
      headers: authHeaders(coordToken),
      payload: {
        title: '     ',
        abstract: '   ',
        keywords: [],
        studentId: '   ',
      },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    assertPureArabicError(body);
    expect(Object.keys(body.error.fieldErrors).length).toBeGreaterThanOrEqual(3);
  });

  it('rejects invalid email on login and profile update with Arabic error', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'invalid-email-format', password: 'Masar@2026' },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    assertPureArabicError(body);
    expect(body.error.fieldErrors.email).toBeTruthy();
  });

  it('rejects invalid 12-digit Libyan National ID on Form 17 committee creation', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/committees',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-01',
        chairId: 'fac-01',
        supervisorId: 'fac-05',
        internalExaminerId: 'fac-03',
        externalExaminerName: 'أ.د. طارق سالم الفرجاني',
        externalExaminerUniversity: 'جامعة طرابلس',
        externalExaminerNationalId: '312345', // Invalid: not 12 digits starting with 1 or 2
        form17Status: 'approved',
      },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    assertPureArabicError(body);
    expect(body.error.fieldErrors.externalExaminerNationalId).toContain('12');
  });

  it('rejects endTime <= startTime on Form 19 and defense session scheduling', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/defense-sessions',
      headers: authHeaders(coordToken),
      payload: {
        thesisId: 'th-16',
        roomId: 'room-02',
        committeeId: 'com-02',
        date: '2026-12-26',
        startTime: '11:00',
        endTime: '10:30',
        status: 'confirmed',
      },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    assertPureArabicError(body);
    expect(body.error.fieldErrors.endTime).toBeTruthy();
  });

  it('rejects matching weights whose sum !== 100 (e.g. 50 + 30 + 30 = 110)', async () => {
    const res = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/admin/settings',
      headers: authHeaders(coordToken),
      payload: {
        activeSemester: 'خريف 2026 / 2027',
        nationalSupervisionCap: 7,
        blindReviewWindowDays: 30,
        matchingWeights: { w1: 50, w2: 30, w3: 30 },
        pdfHeaderUniversity: 'جامعة الزاوية',
        pdfHeaderFaculty: 'كلية تقنية المعلومات',
        pdfHeaderDepartment: 'قسم هندسة البرمجيات',
      },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    assertPureArabicError(body);
    expect(body.error.message).toContain('100%');
  });

  it('rejects negative numbers on external supervision quota', async () => {
    const res = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/faculty/fac-05/external-quota',
      headers: authHeaders(coordToken),
      payload: { externalActiveCount: -2, externalUniversities: [] },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    assertPureArabicError(body);
    expect(body.error.fieldErrors.externalActiveCount).toBeTruthy();
  });

  it('rejects Form 10 grades > 100 (105) and < 0 (-5)', async () => {
    const resHigh = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/form10',
      headers: authHeaders(coordToken),
      payload: {
        monthLabel: 'ديسمبر 2026',
        decision: 'good_progress',
        notes: 'تقييم اختباري للتحقق من حدود الدرجات.',
        criteriaScores: {
          literatureReview: 105,
          methodology: 80,
          implementation: 85,
          writingQuality: 90,
          attendance: 95,
          scheduleAdherence: 80,
        },
      },
    });
    expect(resHigh.statusCode).toBe(400);
    assertPureArabicError(resHigh.json());

    const resNeg = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/form10',
      headers: authHeaders(coordToken),
      payload: {
        monthLabel: 'ديسمبر 2026',
        decision: 'good_progress',
        notes: 'تقييم اختباري للتحقق من الدرجات السالبة.',
        criteriaScores: {
          literatureReview: 80,
          methodology: -5,
          implementation: 85,
          writingQuality: 90,
          attendance: 95,
          scheduleAdherence: 80,
        },
      },
    });
    expect(resNeg.statusCode).toBe(400);
    assertPureArabicError(resNeg.json());
  });

  it('rejects invalid Google Drive URL and file size > 20MB on thesis version upload', async () => {
    const resDrive = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/versions',
      headers: authHeaders(coordToken),
      payload: {
        fileName: 'thesis-v2.pdf',
        fileSizeBytes: 1_500_000,
        storageType: 'drive',
        fileUrl: 'https://malicious-site.example.com/fake-drive',
      },
    });
    expect(resDrive.statusCode).toBe(400);
    const bodyDrive = resDrive.json();
    assertPureArabicError(bodyDrive);
    expect(bodyDrive.error.fieldErrors.fileUrl).toContain('Google Drive');

    const resLarge = await ctx.app.inject({
      method: 'POST',
      url: '/api/theses/th-01/versions',
      headers: authHeaders(coordToken),
      payload: {
        fileName: 'huge-thesis.pdf',
        fileSizeBytes: 25 * 1024 * 1024,
        storageType: 'upload',
        fileUrl: '/uploads/huge-thesis.pdf',
      },
    });
    expect(resLarge.statusCode).toBe(400);
    const bodyLarge = resLarge.json();
    assertPureArabicError(bodyLarge);
    expect(bodyLarge.error.fieldErrors.fileSizeBytes).toContain('20');
  });
});
