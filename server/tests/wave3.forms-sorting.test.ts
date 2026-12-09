import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import {
  saveCommitteeForm17InputSchema,
  submitBlindReviewInputSchema,
  submitExaminerForm19InputSchema,
  submitForm19AvailabilityInputSchema,
} from '../../src/domain/validation';
import { and, eq } from 'drizzle-orm';
import {
  academicForms,
  theses,
  users,
} from '../db/schema';
import {
  listBlindReviewDTOs,
  listCommitteeDTOs,
  listFacultyDTOs,
  listForm19DTOs,
  listRoomDTOs,
  listScheduleSlotDTOs,
  listStudentDTOs,
  listThesisDTOs,
  listUserDocumentsDTO,
} from '../services/dto.service';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('Wave 3 (P2): Form Contracts, Duplicate Email 409, Form 19 Upsert & All 10 Deterministic ORDER BY Queries', () => {
  let ctx: TestContext;
  let fac05Token = '';

  beforeEach(async () => {
    ctx = await createTestContext();
    fac05Token = (await loginAs(ctx.app, 's.rayhan@zu.edu.ly')).token;
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('1. AUD-FORM-004/005/006/009: validates Form 17 National ID, Form 19 exact 3 slots, and Form 23 reportAttachment', () => {
    // Form 17: externalExaminerNationalId MUST be required
    const f17MissingId = saveCommitteeForm17InputSchema.safeParse({
      thesisId: 'th-04',
      chairId: 'fac-01',
      supervisorId: 'fac-06',
      internalExaminerId: 'fac-07',
      externalExaminerName: 'أ.د. طارق الفرجاني',
      externalExaminerUniversity: 'جامعة طرابلس',
      form17Status: 'approved',
    });
    expect(f17MissingId.success).toBe(false);

    // Form 19 internal & external: MUST require 3 slots
    const f19TwoSlots = submitForm19AvailabilityInputSchema.safeParse({
      facultyId: 'fac-05',
      thesisId: 'th-15',
      preferredDates: [
        { date: '2026-12-20', startTime: '09:00', endTime: '11:00' },
        { date: '2026-12-21', startTime: '10:00', endTime: '12:00' },
      ],
    });
    expect(f19TwoSlots.success).toBe(false);

    const exTwoSlots = submitExaminerForm19InputSchema.safeParse({
      status: 'confirmed',
      preferredDates: [
        { date: '2026-12-20', startTime: '09:00', endTime: '11:00' },
        { date: '2026-12-21', startTime: '10:00', endTime: '12:00' },
      ],
      notes: 'ملاحظات الممتحن الخارجي الكاملة.',
    });
    expect(exTwoSlots.success).toBe(false);

    // Form 23: reportAttachment accepted
    const brWithAttachment = submitBlindReviewInputSchema.safeParse({
      recommendation: 'accept_minor_revisions',
      comments: 'ملاحظات علمية تفصيلية حول منهجية البحث.',
      reportAttachment: {
        fileName: 'blind-report.pdf',
        fileSizeBytes: 42_000,
        mimeType: 'application/pdf',
      },
    });
    expect(brWithAttachment.success).toBe(true);
  });

  it('2. AUD-FORM-005: POST /api/form19 upserts on (thesis_id, faculty_id) without creating duplicate rows', async () => {
    const slots1 = [
      { date: '2026-12-20', startTime: '09:00', endTime: '11:00' },
      { date: '2026-12-21', startTime: '10:00', endTime: '12:00' },
      { date: '2026-12-22', startTime: '11:00', endTime: '13:00' },
    ];
    const slots2 = [
      { date: '2026-12-25', startTime: '09:00', endTime: '11:00' },
      { date: '2026-12-26', startTime: '10:00', endTime: '12:00' },
      { date: '2026-12-27', startTime: '11:00', endTime: '13:00' },
    ];

    const res1 = await ctx.app.inject({
      method: 'POST',
      url: '/api/form19',
      headers: authHeaders(fac05Token),
      payload: { facultyId: 'fac-05', thesisId: 'th-15', preferredDates: slots1 },
    });
    expect(res1.statusCode).toBe(201);

    const res2 = await ctx.app.inject({
      method: 'POST',
      url: '/api/form19',
      headers: authHeaders(fac05Token),
      payload: { facultyId: 'fac-05', thesisId: 'th-15', preferredDates: slots2 },
    });
    expect(res2.statusCode).toBe(201);

    const rows = ctx.bundle.db
      .select()
      .from(academicForms)
      .where(eq(academicForms.formType, 'form19'))
      .all()
      .filter((r) => r.facultyId === 'fac-05' && r.thesisId === 'th-15');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.payloadJson).toContain('2026-12-25');
  });

  it('3. AUD-FORM-011: PATCH /api/profile returns 409 EMAIL_ALREADY_IN_USE (not 500) on duplicate email', async () => {
    const res = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/profile',
      headers: authHeaders(fac05Token),
      payload: {
        email: 'z.khalifa@zu.edu.ly',
      },
    });
    expect(res.statusCode).toBe(409);
    expect(res.json<{ error: { code: string } }>().error.code).toBe('EMAIL_ALREADY_IN_USE');
    assertPureArabicError(res.json());
  });

  it('4. AUD-ORD-001/002/005/006/007/009/010: deterministic ORDER BY (newest thesis first, newest Form10 first, committees, slots, form19, blindReviews, userDocs)', async () => {
    // AUD-ORD-001 & AUD-INC-005: Insert newer thesis -> MUST appear at index 0
    ctx.bundle.db
      .insert(theses)
      .values({
        id: 'th-ord-newest',
        code: 'ZU-IT-2026-999',
        title: 'رسالة أحدث لاختبار الترتيب التنازلي',
        abstract: 'ملخص علمي لاختبار ظهور الرسالة الجديدة في الصف الأول.',
        keywords: '["ترتيب"]',
        studentId: 'stu-21',
        primarySupervisorId: 'fac-05',
        coSupervisorId: null,
        preferredSupervisorId: null,
        rankedSupervisorIds: '[]',
        stage: 2,
        stageKey: 'progress_form10',
        status: 'active',
        startedAt: '2026-12-05T12:00:00.000Z',
        expectedDays: 365,
        isFrozen: false,
        frozenAt: null,
        unfrozenAt: null,
        accumulatedFrozenDays: 0,
        frozenReason: null,
        frozenSemesters: 0,
        formsCompleted: '["form3"]',
        revisionChecklist: '[]',
        createdAt: '2099-01-01T00:00:00.000Z',
        updatedAt: '2099-01-01T00:00:00.000Z',
      })
      .run();

    const thesesList = listThesisDTOs(ctx.bundle.db);
    expect(thesesList[0]?.id).toBe('th-ord-newest');

    // AUD-ORD-002: Form 10 reports ordered DESC (newest at index 0)
    ctx.bundle.db
      .insert(academicForms)
      .values({
        id: 'f10-newest',
        formType: 'form10',
        thesisId: 'th-01',
        facultyId: 'fac-06',
        semester: 'ربيع 2099',
        decision: 'excellent_progress',
        payloadJson: '{}',
        notes: 'تقييم أحدث',
        createdAt: '2099-02-01T00:00:00.000Z',
        updatedAt: '2099-02-01T00:00:00.000Z',
      })
      .run();
    const th01 = listThesisDTOs(ctx.bundle.db).find((t) => t.id === 'th-01');
    expect(th01?.form10History[0]?.id).toBe('f10-newest');

    // AUD-ORD-005: Committees ordered DESC by createdAt
    const coms = listCommitteeDTOs(ctx.bundle.db);
    for (let i = 1; i < coms.length; i += 1) {
      expect(coms[i - 1]!.createdAt >= coms[i]!.createdAt).toBe(true);
    }

    // AUD-ORD-006: Schedule slots ordered ASC by date, startTime
    const slots = listScheduleSlotDTOs(ctx.bundle.db);
    for (let i = 1; i < slots.length; i += 1) {
      const prevKey = `${slots[i - 1]!.date}T${slots[i - 1]!.startTime}`;
      const currKey = `${slots[i]!.date}T${slots[i]!.startTime}`;
      expect(prevKey <= currKey).toBe(true);
    }

    // AUD-ORD-007: Form 19 ordered DESC by submittedAt
    const f19s = listForm19DTOs(ctx.bundle.db);
    for (let i = 1; i < f19s.length; i += 1) {
      expect(f19s[i - 1]!.submittedAt >= f19s[i]!.submittedAt).toBe(true);
    }

    // AUD-ORD-009: Blind reviews ordered ASC by expiresAt (dueAt)
    const brs = listBlindReviewDTOs(ctx.bundle.db);
    for (let i = 1; i < brs.length; i += 1) {
      expect(brs[i - 1]!.dueAt <= brs[i]!.dueAt).toBe(true);
    }

    // AUD-ORD-010: User documents ordered DESC by uploadedAt
    const fac01Row = ctx.bundle.db.select({ documentsJson: users.documentsJson }).from(users).where(eq(users.id, 'fac-01')).get();
    const fac01Docs = JSON.parse(fac01Row?.documentsJson ?? '[]') as Array<Record<string, unknown>>;
    fac01Docs.push({
      id: 'doc-newest-ord',
      userId: 'fac-01',
      title: 'مستند أحدث',
      category: 'نموذج',
      fileName: 'newest.pdf',
      sizeLabel: '10 KB',
      uploadedAt: '2099-03-01T00:00:00.000Z',
    });
    ctx.bundle.db
      .update(users)
      .set({ documentsJson: JSON.stringify(fac01Docs) })
      .where(and(eq(users.id, 'fac-01')))
      .run();
    const docs = listUserDocumentsDTO(ctx.bundle.db, 'fac-01');
    expect(docs[0]?.id).toBe('doc-newest-ord');
  });

  it('5. AUD-ORD-003/004/008: deterministic ORDER BY for faculty (totalLoad ASC, fullName ASC), students (createdAt DESC, fullName ASC), and rooms (available DESC, code ASC)', () => {
    // AUD-ORD-003: Faculty ordered by totalLoad ASC, fullName ASC
    const facList = listFacultyDTOs(ctx.bundle.db);
    for (let i = 1; i < facList.length; i += 1) {
      const prevLoad = facList[i - 1]!.localActiveCount + facList[i - 1]!.externalActiveCount;
      const currLoad = facList[i]!.localActiveCount + facList[i]!.externalActiveCount;
      expect(prevLoad <= currLoad).toBe(true);
    }

    // AUD-ORD-004: Students ordered by createdAt DESC, fullName ASC
    ctx.bundle.db
      .insert(users)
      .values({
        id: 'stu-newest-ord',
        name: 'طالب أحدث',
        fullName: 'طالب أحدث',
        email: 'newest.stu@zu.edu.ly',
        emailVerified: true,
        passwordHash: '',
        role: 'student',
        academicDegree: 'طالب دراسات عليا',
        department: 'هندسة البرمجيات',
        whatsapp: '+218920000999',
        createdAt: new Date('2099-04-01T00:00:00.000Z'),
        updatedAt: new Date('2099-04-01T00:00:00.000Z'),
      })
      .run();
    const stuList = listStudentDTOs(ctx.bundle.db);
    expect(stuList[0]?.id).toBe('stu-newest-ord');

    // AUD-ORD-008: Rooms ordered by isAvailable DESC, code ASC
    const roomList = listRoomDTOs(ctx.bundle.db);
    const firstMaintIdx = roomList.findIndex((r) => r.status === 'maintenance');
    const lastAvailIdx = roomList.map((r) => r.status).lastIndexOf('available');
    if (firstMaintIdx !== -1 && lastAvailIdx !== -1) {
      expect(lastAvailIdx).toBeLessThan(firstMaintIdx);
    }
    expect(roomList[0]?.id).toBe('room-01');
  });
});
