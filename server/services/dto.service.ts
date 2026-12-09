import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import type { AnonymizedBlindReviewDTO } from '../../src/domain/rules';
import type {
  AcademicRank,
  AsyncJob,
  AuditLogEntry,
  BlindReviewAttachment,
  BlindReviewRecommendation,
  DefenseCommittee,
  DefenseRoom,
  DefenseScheduleSlot,
  DemoRole,
  FacultyMember,
  Form10Decision,
  Form10Evaluation,
  Form19Availability,
  Form23BlindReview,
  MasarNotification,
  MatchRecommendation,
  PersonalDocument,
  PreferredDateSlot,
  RevisionChecklistItem,
  Student,
  SystemSettings,
  Thesis,
  ThesisBlindReviewSummary,
  ThesisStage,
  UserPreferences,
} from '../../src/domain/schemas';
import type { ExaminerInviteDTO, UserProfileRecord } from '../../src/repositories/types';
import type { MasarDb } from '../db';
import {
  academicForms,
  authTokens,
  defenses,
  notifications,
  systemOps,
  theses,
  users,
} from '../db/schema';

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getNationalCap(db: MasarDb): number {
  const row = db
    .select({ payloadJson: systemOps.payloadJson })
    .from(systemOps)
    .where(and(eq(systemOps.recordType, 'setting'), eq(systemOps.refKey, 'singleton')))
    .get();
  if (!row) return 7;
  const parsed = safeJsonParse<{ nationalCap?: number }>(row.payloadJson, {});
  return parsed.nationalCap ?? 7;
}

export function getActiveLoadMap(db: MasarDb): Map<string, { local: number; external: number }> {
  const localRows = db
    .select({
      supervisorId: theses.primarySupervisorId,
      cnt: sql<number>`count(*)`,
    })
    .from(theses)
    .where(and(isNotNull(theses.primarySupervisorId), inArray(theses.status, ['active', 'frozen'])))
    .groupBy(theses.primarySupervisorId)
    .all();

  const facRows = db
    .select({
      id: users.id,
      external: users.externalSupervisionsCount,
    })
    .from(users)
    .where(inArray(users.role, ['coordinator', 'faculty']))
    .all();

  const localMap = new Map<string, number>();
  for (const r of localRows) {
    if (r.supervisorId) localMap.set(r.supervisorId, Number(r.cnt));
  }

  const out = new Map<string, { local: number; external: number }>();
  for (const f of facRows) {
    out.set(f.id, {
      local: localMap.get(f.id) ?? 0,
      external: f.external,
    });
  }
  return out;
}

function mapUserToFacultyDTO(
  u: typeof users.$inferSelect,
  localCount: number,
  nationalCap: number
): FacultyMember {
  const total = localCount + u.externalSupervisionsCount;
  const available = u.isActive && total < nationalCap && u.isAvailableForNew;
  return {
    id: u.id,
    fullName: u.fullName,
    rank: (u.academicDegree as AcademicRank) || 'أستاذ مساعد',
    department: u.department,
    email: u.email,
    phone: u.whatsapp,
    specializations: safeJsonParse<string[]>(u.specializationTags, []),
    localActiveCount: localCount,
    externalActiveCount: u.externalSupervisionsCount,
    externalUniversities: safeJsonParse<string[]>(u.externalUniversities, []),
    isCoordinator: u.isCoordinator || u.role === 'coordinator',
    isAvailableForNew: available,
    isAvailableForSupervision: available,
    isActive: u.isActive,
    bio: u.bio ?? undefined,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  };
}

export function listFacultyDTOs(db: MasarDb): FacultyMember[] {
  const facUsers = db
    .select()
    .from(users)
    .where(inArray(users.role, ['coordinator', 'faculty']))
    .orderBy(asc(users.fullName))
    .all();
  const loadMap = getActiveLoadMap(db);
  const nationalCap = getNationalCap(db);

  return facUsers
    .map((u) => mapUserToFacultyDTO(u, loadMap.get(u.id)?.local ?? 0, nationalCap))
    .sort((a, b) => {
      const loadDiff =
        a.localActiveCount + a.externalActiveCount - (b.localActiveCount + b.externalActiveCount);
      if (loadDiff !== 0) return loadDiff;
      return a.fullName.localeCompare(b.fullName, 'ar');
    });
}

// R15: Direct indexed PK + indexed COUNT(*) lookup (zero full-table scan)
export function getFacultyDTOById(db: MasarDb, id: string): FacultyMember | null {
  const u = db
    .select()
    .from(users)
    .where(and(eq(users.id, id), inArray(users.role, ['coordinator', 'faculty'])))
    .get();
  if (!u) return null;

  const countRow = db
    .select({ cnt: sql<number>`count(*)` })
    .from(theses)
    .where(and(eq(theses.primarySupervisorId, id), inArray(theses.status, ['active', 'frozen'])))
    .get();
  const nationalCap = getNationalCap(db);
  return mapUserToFacultyDTO(u, Number(countRow?.cnt ?? 0), nationalCap);
}

export function listStudentDTOs(db: MasarDb): Student[] {
  const rows = db
    .select()
    .from(users)
    .where(eq(users.role, 'student'))
    .orderBy(desc(users.createdAt), asc(users.fullName))
    .all();
  return rows.map((u) => ({
    id: u.id,
    registrationNumber: u.registrationNumber ?? u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.whatsapp,
    track: u.department,
    enrollmentSemester: u.enrollmentSemester ?? 'خريف 2025',
    gpa: u.gpa ?? 3.5,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  }));
}

export function getStudentDTOById(db: MasarDb, id: string): Student | null {
  const u = db
    .select()
    .from(users)
    .where(and(eq(users.id, id), eq(users.role, 'student')))
    .get();
  if (!u) return null;
  return {
    id: u.id,
    registrationNumber: u.registrationNumber ?? u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.whatsapp,
    track: u.department,
    enrollmentSemester: u.enrollmentSemester ?? 'خريف 2025',
    gpa: u.gpa ?? 3.5,
    isActive: u.isActive,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  };
}

export function buildThesisBlindReviewSummary(
  tokenRow: typeof authTokens.$inferSelect
): ThesisBlindReviewSummary {
  const payload = safeJsonParse<{
    recommendation?: BlindReviewRecommendation | null;
    comments?: string | null;
    reportAttachment?: BlindReviewAttachment | null;
  }>(tokenRow.payloadJson, {});
  return {
    blindCode: tokenRow.anonymousCode ?? `ZU-BLIND-${tokenRow.id}`,
    anonymousAlias: tokenRow.anonymousAlias ?? 'محكم علمي سري',
    status: tokenRow.status === 'expired' ? 'overdue' : (tokenRow.status as 'pending' | 'submitted' | 'overdue'),
    dueAt: tokenRow.expiresAt,
    submittedAt: tokenRow.status === 'submitted' ? tokenRow.updatedAt : null,
    recommendation: payload.recommendation ?? null,
    comments: payload.comments ?? null,
    reportAttachment: payload.reportAttachment ?? null,
  };
}

function mapThesisRowToDTO(
  t: typeof theses.$inferSelect,
  f10History: Form10Evaluation[],
  brRow: typeof authTokens.$inferSelect | undefined,
  defRow: typeof defenses.$inferSelect | undefined
): Thesis {
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    abstract: t.abstract,
    keywords: safeJsonParse<string[]>(t.keywords, []),
    studentId: t.studentId,
    supervisorId: t.primarySupervisorId,
    coSupervisorId: t.coSupervisorId,
    preferredSupervisorId: t.preferredSupervisorId ?? null,
    rankedSupervisorIds: safeJsonParse<string[]>(t.rankedSupervisorIds, []),
    stage: t.stageKey as ThesisStage,
    status: t.status,
    startedAt: t.startedAt,
    expectedDays: t.expectedDays,
    form6Freeze: {
      isFrozen: t.isFrozen,
      frozenAt: t.frozenAt,
      unfrozenAt: t.unfrozenAt,
      accumulatedFrozenDays: t.accumulatedFrozenDays,
      reason: t.frozenReason,
    },
    form10History: f10History,
    blindReviewId: brRow?.id ?? null,
    blindReview: brRow ? buildThesisBlindReviewSummary(brRow) : null,
    committeeId: defRow?.id ?? null,
    defenseSlotId: defRow?.sessionStatus ? defRow.id : null,
    formsCompleted: safeJsonParse<string[]>(t.formsCompleted, []),
    revisionChecklist: safeJsonParse<RevisionChecklistItem[]>(t.revisionChecklist, []),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

export function listThesisDTOs(db: MasarDb): Thesis[] {
  const thesisRows = db
    .select()
    .from(theses)
    .orderBy(desc(theses.createdAt), desc(theses.id))
    .all();
  const f10Rows = db
    .select()
    .from(academicForms)
    .where(eq(academicForms.formType, 'form10'))
    .orderBy(desc(academicForms.createdAt), desc(academicForms.id))
    .all();
  const brRows = db
    .select()
    .from(authTokens)
    .where(eq(authTokens.tokenType, 'blind_review'))
    .all();
  const defRows = db
    .select()
    .from(defenses)
    .where(eq(defenses.committeeStatus, 'active'))
    .all();

  const f10ByThesis = new Map<string, Form10Evaluation[]>();
  for (const r of f10Rows) {
    const list = f10ByThesis.get(r.thesisId) ?? [];
    list.push({
      id: r.id,
      thesisId: r.thesisId,
      facultyId: r.facultyId,
      monthLabel: r.semester ?? '',
      decision: (r.decision ?? 'good_progress') as Form10Decision,
      notes: r.notes,
      submittedAt: r.createdAt,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    });
    f10ByThesis.set(r.thesisId, list);
  }

  const brByThesis = new Map<string, typeof authTokens.$inferSelect>();
  for (const b of brRows) {
    if (b.thesisId) brByThesis.set(b.thesisId, b);
  }
  const defByThesis = new Map(defRows.map((d) => [d.thesisId, d]));

  return thesisRows.map((t) =>
    mapThesisRowToDTO(
      t,
      f10ByThesis.get(t.id) ?? [],
      brByThesis.get(t.id),
      defByThesis.get(t.id)
    )
  );
}

// R15: Direct indexed PK + indexed child lookups (zero full-table scan)
export function getThesisDTOById(db: MasarDb, id: string): Thesis | null {
  const t = db.select().from(theses).where(eq(theses.id, id)).get();
  if (!t) return null;

  const f10Rows = db
    .select()
    .from(academicForms)
    .where(and(eq(academicForms.thesisId, id), eq(academicForms.formType, 'form10')))
    .orderBy(desc(academicForms.createdAt), desc(academicForms.id))
    .all()
    .map((r) => ({
      id: r.id,
      thesisId: r.thesisId,
      facultyId: r.facultyId,
      monthLabel: r.semester ?? '',
      decision: (r.decision ?? 'good_progress') as Form10Decision,
      notes: r.notes,
      submittedAt: r.createdAt,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));

  const brRow = db
    .select()
    .from(authTokens)
    .where(and(eq(authTokens.thesisId, id), eq(authTokens.tokenType, 'blind_review')))
    .get();

  const defRow = db
    .select()
    .from(defenses)
    .where(and(eq(defenses.thesisId, id), eq(defenses.committeeStatus, 'active')))
    .get();

  return mapThesisRowToDTO(t, f10Rows, brRow, defRow);
}

export function listBlindReviewDTOs(db: MasarDb): Form23BlindReview[] {
  const rows = db
    .select()
    .from(authTokens)
    .where(eq(authTokens.tokenType, 'blind_review'))
    .orderBy(asc(authTokens.expiresAt), desc(authTokens.createdAt))
    .all();

  return rows.map((row) => {
    const payload = safeJsonParse<{
      recommendation?: BlindReviewRecommendation | null;
      comments?: string | null;
    }>(row.payloadJson, {});
    return {
      id: row.id,
      thesisId: row.thesisId ?? '',
      token: row.tokenHash,
      anonymousCode: row.anonymousCode ?? `ZU-BLIND-${row.id}`,
      reviewerAlias: row.anonymousAlias ?? 'محكم علمي سري',
      assignedAt: row.createdAt,
      dueAt: row.expiresAt,
      status: row.status === 'expired' ? 'overdue' : (row.status as 'pending' | 'submitted' | 'overdue'),
      recommendation: payload.recommendation ?? null,
      comments: payload.comments ?? null,
      submittedAt: row.status === 'submitted' ? row.updatedAt : null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  });
}

/**
 * STRICT FORM 23 ANONYMITY: Allow-listed DTO containing ZERO studentName,
 * studentId, studentEmail, or supervisorName fields.
 */
export function buildAnonymizedBlindReviewDTO(
  thesisRow: typeof theses.$inferSelect,
  tokenRow: typeof authTokens.$inferSelect
): AnonymizedBlindReviewDTO {
  const payload = safeJsonParse<{
    recommendation?: BlindReviewRecommendation | null;
    comments?: string | null;
    reportAttachment?: BlindReviewAttachment | null;
  }>(tokenRow.payloadJson, {});
  return {
    reviewId: tokenRow.id,
    token: tokenRow.tokenHash,
    anonymousCode: tokenRow.anonymousCode ?? `ZU-BLIND-${tokenRow.id}`,
    reviewerAlias: tokenRow.anonymousAlias ?? 'محكم علمي سري',
    thesisCode: thesisRow.code,
    title: thesisRow.title,
    abstract: thesisRow.abstract,
    keywords: safeJsonParse<string[]>(thesisRow.keywords, []),
    assignedAt: tokenRow.createdAt,
    dueAt: tokenRow.expiresAt,
    status: tokenRow.status === 'expired' ? 'overdue' : (tokenRow.status as 'pending' | 'submitted' | 'overdue'),
    recommendation: payload.recommendation ?? null,
    comments: payload.comments ?? null,
    reportAttachment: payload.reportAttachment ?? null,
    submittedAt: tokenRow.status === 'submitted' ? tokenRow.updatedAt : null,
  };
}

export function mapDefenseToCommitteeDTO(c: typeof defenses.$inferSelect): DefenseCommittee {
  return {
    id: c.id,
    thesisId: c.thesisId,
    chairId: c.chairId,
    supervisorId: c.supervisorId,
    internalExaminerId: c.internalExaminerId,
    externalExaminerName: c.externalExaminerName,
    externalExaminerUniversity: c.externalExaminerUniversity,
    externalExaminerToken: c.externalExaminerToken,
    externalExaminerStatus: c.externalExaminerStatus,
    externalExaminerPreferredDate: c.externalExaminerPreferredDate,
    externalExaminerNotes: c.externalExaminerNotes,
    form17Status: c.form17Status,
    approvedAt: c.form17Status === 'approved' ? c.updatedAt : null,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export function listCommitteeDTOs(db: MasarDb): DefenseCommittee[] {
  return db
    .select()
    .from(defenses)
    .orderBy(desc(defenses.createdAt), desc(defenses.id))
    .all()
    .map(mapDefenseToCommitteeDTO);
}

export interface ExtendedExaminerInviteDTO extends ExaminerInviteDTO {
  preferredDates: PreferredDateSlot[];
  submittedAt: string | null;
}

export function buildExaminerInviteDTO(
  db: MasarDb,
  token: string
): ExtendedExaminerInviteDTO | null {
  const com = db
    .select()
    .from(defenses)
    .where(eq(defenses.externalExaminerToken, token))
    .get();
  if (!com) return null;

  const thesisRow = db.select().from(theses).where(eq(theses.id, com.thesisId)).get();
  if (!thesisRow) return null;

  // R15: Direct indexed IN query instead of full-table scan on users
  const neededUserIds = Array.from(
    new Set([thesisRow.studentId, com.supervisorId, com.chairId, com.internalExaminerId])
  );
  const userRows = db
    .select({ id: users.id, fullName: users.fullName })
    .from(users)
    .where(inArray(users.id, neededUserIds))
    .all();
  const userById = new Map(userRows.map((u) => [u.id, u.fullName]));

  const roomRow = com.roomId
    ? db
        .select()
        .from(systemOps)
        .where(and(eq(systemOps.recordType, 'room'), eq(systemOps.id, com.roomId)))
        .get()
    : undefined;

  const tokRow = db
    .select()
    .from(authTokens)
    .where(eq(authTokens.tokenHash, token))
    .get();
  const payload = safeJsonParse<{ preferredDates?: PreferredDateSlot[] }>(tokRow?.payloadJson, {});

  return {
    committee: mapDefenseToCommitteeDTO(com),
    thesisTitle: thesisRow.title,
    thesisCode: thesisRow.code,
    studentName: userById.get(thesisRow.studentId) ?? 'طالب دراسات عليا',
    supervisorName: userById.get(com.supervisorId) ?? 'المشرف العلمي',
    chairName: userById.get(com.chairId) ?? 'رئيس اللجنة',
    internalExaminerName: userById.get(com.internalExaminerId) ?? 'الممتحن الداخلي',
    scheduledSlot:
      com.sessionStatus && com.roomId && com.date && com.startTime && com.endTime
        ? {
            id: com.id,
            thesisId: com.thesisId,
            committeeId: com.id,
            roomId: com.roomId,
            date: com.date,
            startTime: com.startTime,
            endTime: com.endTime,
            status: com.sessionStatus === 'proposed' ? 'proposed' : 'confirmed',
            createdAt: com.createdAt,
            updatedAt: com.updatedAt,
          }
        : null,
    room: roomRow ? mapRoomOpDTO(roomRow) : null,
    preferredDates: payload.preferredDates ?? [],
    submittedAt: tokRow?.status === 'submitted' ? tokRow.updatedAt : null,
  };
}

export function mapRoomOpDTO(r: typeof systemOps.$inferSelect): DefenseRoom {
  const p = safeJsonParse<{
    code?: string;
    name?: string;
    building?: string;
    capacity?: number;
    hasProjector?: boolean;
    hasVideoConf?: boolean;
    isAvailable?: boolean;
  }>(r.payloadJson, {});
  const isAvailable = p.isAvailable ?? r.status === 'available';
  return {
    id: r.id,
    code: p.code ?? r.refKey ?? r.id,
    name: p.name ?? r.id,
    building: p.building ?? 'مبنى كلية تقنية المعلومات',
    capacity: p.capacity ?? 25,
    hasProjector: p.hasProjector ?? true,
    hasVideoConf: p.hasVideoConf ?? false,
    status: isAvailable ? 'available' : 'maintenance',
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export function listRoomDTOs(db: MasarDb): DefenseRoom[] {
  return db
    .select()
    .from(systemOps)
    .where(eq(systemOps.recordType, 'room'))
    .all()
    .map(mapRoomOpDTO)
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'available' ? -1 : 1;
      return (a.code ?? a.id).localeCompare(b.code ?? b.id);
    });
}

export function listScheduleSlotDTOs(db: MasarDb): DefenseScheduleSlot[] {
  return db
    .select()
    .from(defenses)
    .where(isNotNull(defenses.sessionStatus))
    .orderBy(asc(defenses.date), asc(defenses.startTime), asc(defenses.id))
    .all()
    .filter((d) => d.sessionStatus && d.roomId && d.date && d.startTime && d.endTime)
    .map((s) => ({
      id: s.id,
      thesisId: s.thesisId,
      committeeId: s.id,
      roomId: s.roomId!,
      date: s.date!,
      startTime: s.startTime!,
      endTime: s.endTime!,
      status: s.sessionStatus === 'proposed' ? 'proposed' : 'confirmed',
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    }));
}

export function listForm19DTOs(db: MasarDb): Form19Availability[] {
  return db
    .select()
    .from(academicForms)
    .where(eq(academicForms.formType, 'form19'))
    .orderBy(desc(academicForms.updatedAt), desc(academicForms.id))
    .all()
    .map((f) => {
      const payload = safeJsonParse<{ preferredDates?: PreferredDateSlot[] }>(f.payloadJson, {});
      return {
        id: f.id,
        facultyId: f.facultyId,
        thesisId: f.thesisId,
        preferredDates: payload.preferredDates ?? [],
        submittedAt: f.updatedAt,
        createdAt: f.createdAt,
        updatedAt: f.updatedAt,
      };
    });
}

export function listMatchRecommendationDTOs(
  db: MasarDb,
  thesisId?: string
): MatchRecommendation[] {
  const rows = thesisId
    ? db
        .select({ matchRecommendationsJson: theses.matchRecommendationsJson })
        .from(theses)
        .where(eq(theses.id, thesisId))
        .all()
    : db.select({ matchRecommendationsJson: theses.matchRecommendationsJson }).from(theses).all();

  const out: MatchRecommendation[] = [];
  for (const r of rows) {
    const recs = safeJsonParse<MatchRecommendation[]>(r.matchRecommendationsJson, []);
    out.push(...recs);
  }
  return out.sort((a, b) => a.algorithmRank - b.algorithmRank);
}

export function mapAsyncJobDTO(j: typeof systemOps.$inferSelect): AsyncJob {
  const p = safeJsonParse<{
    type?: 'matching' | 'scheduling';
    progress?: number;
    stepLabel?: string;
    result?: { summary?: string } | null;
    error?: string | null;
    completedAt?: string | null;
  }>(j.payloadJson, {});
  return {
    id: j.id,
    jobId: j.id,
    type: p.type === 'matching' ? 'smart_matching' : 'ortools_schedule',
    status: (j.status ?? 'queued') as AsyncJob['status'],
    progress: p.progress ?? 0,
    stepLabel: p.stepLabel ?? 'في قائمة الانتظار',
    createdAt: j.createdAt,
    updatedAt: j.updatedAt,
    completedAt: p.completedAt ?? null,
    resultSummary: p.result?.summary ?? p.error ?? null,
  };
}

export function getSystemSettingsDTO(db: MasarDb): SystemSettings {
  const row = db
    .select()
    .from(systemOps)
    .where(and(eq(systemOps.recordType, 'setting'), eq(systemOps.refKey, 'singleton')))
    .get();
  if (!row) {
    return {
      activeSemester: 'خريف 2026 / 2027',
      nationalSupervisionCap: 7,
      blindReviewWindowDays: 30,
      matchingWeights: { w1: 0.45, w2: 0.35, w3: 0.2 },
      pdfHeaderUniversity: 'جامعة الزاوية — مكتب الدراسات العليا والتدريب',
      pdfHeaderFaculty: 'كلية تقنية المعلومات',
      pdfHeaderDepartment: 'قسم هندسة البرمجيات',
      updatedAt: new Date().toISOString(),
    };
  }
  const p = safeJsonParse<{
    activeSemester: string;
    nationalCap: number;
    blindReviewDays: number;
    weightSim: number;
    weightPref: number;
    weightLoad: number;
    universityHeader: string;
    facultyHeader: string;
    departmentHeader: string;
  }>(row.payloadJson, {
    activeSemester: 'خريف 2026 / 2027',
    nationalCap: 7,
    blindReviewDays: 30,
    weightSim: 45,
    weightPref: 35,
    weightLoad: 20,
    universityHeader: 'جامعة الزاوية — مكتب الدراسات العليا والتدريب',
    facultyHeader: 'كلية تقنية المعلومات',
    departmentHeader: 'قسم هندسة البرمجيات',
  });
  return {
    activeSemester: p.activeSemester,
    nationalSupervisionCap: p.nationalCap,
    blindReviewWindowDays: p.blindReviewDays,
    matchingWeights: {
      w1: p.weightSim / 100,
      w2: p.weightPref / 100,
      w3: p.weightLoad / 100,
    },
    pdfHeaderUniversity: p.universityHeader,
    pdfHeaderFaculty: p.facultyHeader,
    pdfHeaderDepartment: p.departmentHeader,
    updatedAt: row.updatedAt,
  };
}

export function getUserProfileDTO(db: MasarDb, userId: string): UserProfileRecord | null {
  const u = db.select().from(users).where(eq(users.id, userId)).get();
  if (!u) return null;

  const countRow = db
    .select({ cnt: sql<number>`count(*)` })
    .from(theses)
    .where(and(eq(theses.primarySupervisorId, userId), inArray(theses.status, ['active', 'frozen'])))
    .get();

  return {
    userId: u.id,
    role: u.role,
    fullName: u.fullName,
    email: u.email,
    phone: u.whatsapp,
    departmentOrTrack: u.department,
    rankOrSemester:
      u.role === 'student' ? (u.enrollmentSemester ?? 'خريف 2025') : u.academicDegree,
    registrationNumber: u.registrationNumber ?? undefined,
    gpa: u.gpa ?? undefined,
    bio: u.bio ?? undefined,
    specializations: safeJsonParse<string[]>(u.specializationTags, []),
    localActiveCount: Number(countRow?.cnt ?? 0),
    externalActiveCount: u.externalSupervisionsCount,
    externalUniversities: safeJsonParse<string[]>(u.externalUniversities, []),
    updatedAt: u.updatedAt.toISOString(),
  };
}

export function getUserPreferencesDTO(db: MasarDb, userId: string): UserPreferences {
  const u = db.select().from(users).where(eq(users.id, userId)).get();
  return {
    userId,
    fontScale: u?.fontSizeScale ?? '100',
    emailAlerts: u?.emailAlerts ?? true,
    whatsappAlerts: u?.whatsappAlerts ?? true,
    deadlineReminders: u?.deadlineReminders ?? true,
    updatedAt: u?.updatedAt.toISOString() ?? new Date().toISOString(),
  };
}

export function listUserDocumentsDTO(db: MasarDb, userId: string): PersonalDocument[] {
  const u = db
    .select({ documentsJson: users.documentsJson })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  const docs = safeJsonParse<PersonalDocument[]>(u?.documentsJson, []);
  return [...docs].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export function listNotificationDTOs(db: MasarDb, role?: DemoRole): MasarNotification[] {
  const rows = db
    .select()
    .from(notifications)
    .orderBy(desc(notifications.createdAt))
    .all();
  const mapped: MasarNotification[] = rows.map((n) => {
    const meta = safeJsonParse<{
      category?: MasarNotification['category'];
      severity?: MasarNotification['severity'];
      href?: string;
    }>(n.type, {});
    return {
      id: n.id,
      title: n.title,
      body: n.message,
      category: meta.category ?? 'proposal',
      severity: meta.severity ?? 'info',
      href: meta.href ?? '/',
      createdAt: n.createdAt,
      read: n.isRead,
      targetRoles: safeJsonParse<DemoRole[]>(n.targetRoles, []),
    };
  });
  if (!role) return mapped;
  return mapped.filter((n) => n.targetRoles.includes(role));
}

export function listAuditLogDTOs(db: MasarDb): AuditLogEntry[] {
  return db
    .select()
    .from(systemOps)
    .where(eq(systemOps.recordType, 'audit'))
    .orderBy(desc(systemOps.createdAt))
    .all()
    .map((l) => {
      const p = safeJsonParse<{
        actorName?: string;
        actorRole?: DemoRole;
        action?: string;
        details?: string;
      }>(l.payloadJson, {});
      return {
        id: l.id,
        actorName: p.actorName ?? 'النظام',
        actorRole: p.actorRole ?? 'coordinator',
        action: p.action ?? 'SYSTEM_EVENT',
        entityType: l.entityType ?? 'system',
        entityId: l.entityId ?? l.id,
        details: p.details ?? '',
        timestamp: l.createdAt,
        createdAt: l.createdAt,
        updatedAt: l.updatedAt,
      };
    });
}

export function recordAuditLog(
  db: MasarDb,
  entry: {
    actorId?: string | null;
    actorName: string;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string;
    details: string;
    beforeJson?: unknown;
    afterJson?: unknown;
  }
): void {
  const nowIso = new Date().toISOString();
  db.insert(systemOps)
    .values({
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      recordType: 'audit',
      refKey: null,
      actorId: entry.actorId ?? null,
      entityType: entry.entityType,
      entityId: entry.entityId,
      status: 'logged',
      payloadJson: JSON.stringify({
        actorName: entry.actorName,
        actorRole: entry.actorRole,
        action: entry.action,
        details: entry.details,
        beforeJson: entry.beforeJson ?? null,
        afterJson: entry.afterJson ?? null,
      }),
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .run();
}
