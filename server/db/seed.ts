import fs from 'node:fs';
import { Database } from 'bun:sqlite';
import { sql } from 'drizzle-orm';
import { createZawiaSeedState } from '../../src/mocks/zawiaSeed';
import type { ThesisStage } from '../../src/domain/schemas';
import { applySchemaDdl, createDatabase, DEFAULT_DB_PATH, type MasarDb } from './index';
import {
  academicForms,
  authTokens,
  defenses,
  notifications,
  systemOps,
  theses,
  thesisComments,
  thesisVersions,
  users,
} from './schema';

export const DEFAULT_DEMO_PASSWORD = 'Masar@2026';

const STAGE_KEY_TO_NUM: Record<ThesisStage, number> = {
  proposal_form3: 1,
  supervisor_assignment_form13: 1,
  progress_form10: 2,
  blind_review_form23: 3,
  defense_scheduled_form17: 4,
  completed_form25: 4,
};

const ROOM_CODES = [
  'A101', 'A102', 'A103', 'A104', 'A105',
  'B201', 'B202', 'B203', 'B204', 'B205',
  'C301', 'C302', 'C303', 'C304', 'C305',
];

let cachedPasswordHash: string | null = null;
async function getDemoPasswordHash(): Promise<string> {
  if (!cachedPasswordHash) {
    cachedPasswordHash = await Bun.password.hash(DEFAULT_DEMO_PASSWORD);
  }
  return cachedPasswordHash;
}

export interface SeedSummary {
  usersCount: number;
  facultyCount: number;
  studentsCount: number;
  roomsCount: number;
  thesesCount: number;
  defensesCount: number;
  authTokensCount: number;
}

export async function seedDatabase(db: MasarDb, sqlite?: Database): Promise<SeedSummary> {
  const seed = createZawiaSeedState();
  const passwordHash = await getDemoPasswordHash();
  const now = new Date();
  const nowIso = now.toISOString();
  const addDaysIso = (days: number) =>
    new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

  // Pre-group user documents by userId for embedding into users.documents_json
  const docsByUser = new Map<string, typeof seed.userDocuments>();
  for (const doc of seed.userDocuments) {
    const arr = docsByUser.get(doc.userId) ?? [];
    arr.push(doc);
    docsByUser.set(doc.userId, arr);
  }

  // Pre-group match recommendations by thesisId for embedding into theses.match_recommendations_json
  const recsByThesis = new Map<string, typeof seed.matchRecommendations>();
  for (const rec of seed.matchRecommendations) {
    const arr = recsByThesis.get(rec.thesisId) ?? [];
    arr.push(rec);
    recsByThesis.set(rec.thesisId, arr);
  }

  // 1. Users: 25 ZU IT Faculty (merging faculty_profiles + user_documents)
  for (const fac of seed.faculty) {
    const prefs = seed.userPreferences[fac.id];
    const createdAt = new Date(fac.createdAt);
    const updatedAt = new Date(fac.updatedAt);

    await db
      .insert(users)
      .values({
        id: fac.id,
        name: fac.fullName,
        fullName: fac.fullName,
        email: fac.email.toLowerCase(),
        emailVerified: true,
        image: null,
        passwordHash,
        role: fac.isCoordinator ? 'coordinator' : 'faculty',
        academicDegree: fac.rank,
        department: fac.department,
        whatsapp: fac.phone,
        registrationNumber: null,
        enrollmentSemester: null,
        gpa: null,
        fontSizeScale: prefs?.fontScale ?? '100',
        emailAlerts: prefs?.emailAlerts ?? true,
        whatsappAlerts: prefs?.whatsappAlerts ?? true,
        deadlineReminders: prefs?.deadlineReminders ?? true,
        isActive: true,
        specializationTags: JSON.stringify(fac.specializations),
        externalSupervisionsCount: fac.externalActiveCount,
        externalUniversities: JSON.stringify(fac.externalUniversities),
        bio: fac.bio ?? null,
        maxCap: 7,
        isCoordinator: fac.isCoordinator,
        isAvailableForNew: fac.isAvailableForNew,
        documentsJson: JSON.stringify(docsByUser.get(fac.id) ?? []),
        createdAt,
        updatedAt,
      })
      .onConflictDoNothing();
  }

  // 1b. Users: 24 ZU Postgraduate Students
  for (const stu of seed.students) {
    const prefs = seed.userPreferences[stu.id];
    const createdAt = new Date(stu.createdAt);
    const updatedAt = new Date(stu.updatedAt);

    await db
      .insert(users)
      .values({
        id: stu.id,
        name: stu.fullName,
        fullName: stu.fullName,
        email: stu.email.toLowerCase(),
        emailVerified: true,
        image: null,
        passwordHash,
        role: 'student',
        academicDegree: 'طالب دراسات عليا',
        department: stu.track,
        whatsapp: stu.phone,
        registrationNumber: stu.registrationNumber,
        enrollmentSemester: stu.enrollmentSemester,
        gpa: stu.gpa,
        fontSizeScale: prefs?.fontScale ?? '100',
        emailAlerts: prefs?.emailAlerts ?? true,
        whatsappAlerts: prefs?.whatsappAlerts ?? true,
        deadlineReminders: prefs?.deadlineReminders ?? true,
        isActive: true,
        specializationTags: '[]',
        externalSupervisionsCount: 0,
        externalUniversities: '[]',
        bio: null,
        maxCap: 7,
        isCoordinator: false,
        isAvailableForNew: false,
        documentsJson: JSON.stringify(docsByUser.get(stu.id) ?? []),
        createdAt,
        updatedAt,
      })
      .onConflictDoNothing();
  }

  // 2. Theses + Immutable Versions + Comments + Form 10 (academic_forms)
  const activeZawiaCountBySupervisor = new Map<string, number>();

  for (const th of seed.theses) {
    const thesisStatus: 'active' | 'frozen' | 'completed' | 'withdrawn' =
      th.stage === 'completed_form25'
        ? 'completed'
        : th.form6Freeze.isFrozen
          ? 'frozen'
          : 'active';

    await db
      .insert(theses)
      .values({
        id: th.id,
        code: th.code,
        title: th.title,
        abstract: th.abstract,
        keywords: JSON.stringify(th.keywords),
        studentId: th.studentId,
        primarySupervisorId: th.supervisorId,
        coSupervisorId: th.coSupervisorId,
        preferredSupervisorId: th.supervisorId ? null : 'fac-06',
        rankedSupervisorIds: th.supervisorId ? '[]' : JSON.stringify(['fac-06', 'fac-07', 'fac-16']),
        stage: STAGE_KEY_TO_NUM[th.stage],
        stageKey: th.stage,
        status: thesisStatus,
        startedAt: th.startedAt,
        expectedDays: th.expectedDays,
        isFrozen: th.form6Freeze.isFrozen,
        frozenAt: th.form6Freeze.frozenAt,
        unfrozenAt: th.form6Freeze.unfrozenAt,
        accumulatedFrozenDays: th.form6Freeze.accumulatedFrozenDays,
        frozenReason: th.form6Freeze.reason,
        frozenSemesters: th.form6Freeze.isFrozen ? 1 : 0,
        formsCompleted: JSON.stringify(th.formsCompleted),
        revisionChecklist: JSON.stringify(th.revisionChecklist),
        matchRecommendationsJson: JSON.stringify(recsByThesis.get(th.id) ?? []),
        createdAt: th.createdAt,
        updatedAt: th.updatedAt,
      })
      .onConflictDoNothing();

    if (th.supervisorId && (thesisStatus === 'active' || thesisStatus === 'frozen')) {
      activeZawiaCountBySupervisor.set(
        th.supervisorId,
        (activeZawiaCountBySupervisor.get(th.supervisorId) ?? 0) + 1
      );
    }

    const verId = `ver-${th.id}-1`;
    await db
      .insert(thesisVersions)
      .values({
        id: verId,
        thesisId: th.id,
        versionNumber: 1,
        fileName: `${th.code}-v1.pdf`,
        fileSizeBytes: 2_450_000,
        fileUrl: `https://drive.google.com/file/d/${th.id}-v1/view`,
        storageType: 'drive',
        uploadedAt: th.createdAt,
      })
      .onConflictDoNothing();

    if (th.supervisorId) {
      await db
        .insert(thesisComments)
        .values({
          id: `cmt-${th.id}-1`,
          thesisId: th.id,
          versionId: verId,
          authorId: th.supervisorId,
          pageRef: 'ص 14',
          body: 'يرجى توضيح منهجية التقييم التجريبي ومقارنة النتائج مع الدراسات السابقة.',
          status: 'open',
          createdAt: th.updatedAt,
        })
        .onConflictDoNothing();
    }

    for (const f10 of th.form10History) {
      await db
        .insert(academicForms)
        .values({
          id: f10.id,
          formType: 'form10',
          thesisId: th.id,
          facultyId: f10.facultyId,
          semester: f10.monthLabel,
          decision: f10.decision,
          payloadJson: JSON.stringify({
            criteriaScores: {
              literatureReview: 85,
              methodology: 82,
              implementation: 88,
              writingQuality: 84,
              attendance: 90,
              scheduleAdherence: 86,
            },
          }),
          notes: f10.notes,
          createdAt: f10.createdAt,
          updatedAt: f10.createdAt,
        })
        .onConflictDoNothing();
    }
  }

  // 2b. Historical-cohort active theses so each faculty member's authoritative localActiveCount
  //     (COUNT(*) FROM theses WHERE primary_supervisor_id = ? AND status IN ('active','frozen'))
  //     matches their exact seeded 7/7 cap baseline with 100% real FK integrity.
  const histDate = new Date('2025-09-15T00:00:00.000Z');
  const histIso = '2025-09-15T00:00:00.000Z';
  for (const fac of seed.faculty) {
    const existingLocal = activeZawiaCountBySupervisor.get(fac.id) ?? 0;
    const missingLocal = Math.max(0, fac.localActiveCount - existingLocal);
    for (let i = 1; i <= missingLocal; i += 1) {
      const stuId = `stu-hist-${fac.id}-${i}`;
      const thId = `th-hist-${fac.id}-${i}`;
      await db
        .insert(users)
        .values({
          id: stuId,
          name: `طالب دفعة سابقة (${fac.id}-${i})`,
          fullName: `طالب دفعة سابقة (${fac.id}-${i})`,
          email: `hist.${fac.id}.${i}@zu.edu.ly`,
          emailVerified: true,
          image: null,
          passwordHash,
          role: 'student',
          academicDegree: 'طالب دراسات عليا',
          department: 'قسم هندسة البرمجيات',
          whatsapp: '+218920000099',
          registrationNumber: `2025-${fac.id.replace('fac-', '')}${i}`,
          enrollmentSemester: 'خريف 2025',
          gpa: 3.45,
          fontSizeScale: '100',
          emailAlerts: true,
          whatsappAlerts: true,
          deadlineReminders: true,
          isActive: true,
          specializationTags: '[]',
          externalSupervisionsCount: 0,
          externalUniversities: '[]',
          bio: null,
          maxCap: 7,
          isCoordinator: false,
          isAvailableForNew: false,
          documentsJson: '[]',
          createdAt: histDate,
          updatedAt: histDate,
        })
        .onConflictDoNothing();

      await db
        .insert(theses)
        .values({
          id: thId,
          code: `ZU-IT-2025-${fac.id.replace('fac-', '')}${i}`,
          title: `أطروحة بحثية قيد المتابعة — دفعة 2025 (${fac.fullName})`,
          abstract: 'رسالة ماجستير مسجلة ومفعلة ضمن النصاب الإشرافي المعتمد لقسم هندسة البرمجيات.',
          keywords: JSON.stringify(['هندسة البرمجيات', 'جامعة الزاوية']),
          studentId: stuId,
          primarySupervisorId: fac.id,
          coSupervisorId: null,
          preferredSupervisorId: null,
          rankedSupervisorIds: '[]',
          stage: 2,
          stageKey: 'progress_form10',
          status: 'active',
          startedAt: histIso,
          expectedDays: 365,
          isFrozen: false,
          frozenAt: null,
          unfrozenAt: null,
          accumulatedFrozenDays: 0,
          frozenReason: null,
          frozenSemesters: 0,
          formsCompleted: JSON.stringify(['form3', 'form13']),
          revisionChecklist: JSON.stringify([]),
          matchRecommendationsJson: '[]',
          createdAt: histIso,
          updatedAt: histIso,
        })
        .onConflictDoNothing();
    }
  }

  // 3. Academic Forms: Form 19 Availability
  for (const f19 of seed.form19Availability) {
    await db
      .insert(academicForms)
      .values({
        id: f19.id,
        formType: 'form19',
        thesisId: f19.thesisId,
        facultyId: f19.facultyId,
        semester: null,
        decision: null,
        payloadJson: JSON.stringify({ preferredDates: f19.preferredDates }),
        notes: '',
        createdAt: f19.createdAt,
        updatedAt: f19.updatedAt,
      })
      .onConflictDoNothing();
  }

  // 4. Defenses (merges committees + defense_sessions) & External Examiner Tokens
  const slotByCommittee = new Map(seed.scheduleSlots.map((s) => [s.committeeId, s]));
  for (let idx = 0; idx < seed.committees.length; idx += 1) {
    const raw = seed.committees[idx];
    if (!raw) continue;
    const isPrimaryDemoExaminer = raw.externalExaminerToken === 'exam-tok-2026-01';
    const examinerStatus = isPrimaryDemoExaminer ? 'pending' : raw.externalExaminerStatus;
    const examinerPrefDate = isPrimaryDemoExaminer ? null : raw.externalExaminerPreferredDate;
    const examinerNotes = isPrimaryDemoExaminer ? null : raw.externalExaminerNotes;
    const slot = slotByCommittee.get(raw.id);

    await db
      .insert(defenses)
      .values({
        id: raw.id,
        thesisId: raw.thesisId,
        type: 'defense',
        chairId: raw.chairId,
        supervisorId: raw.supervisorId,
        internalExaminerId: raw.internalExaminerId,
        externalExaminerName: raw.externalExaminerName,
        externalExaminerUniversity: raw.externalExaminerUniversity,
        externalExaminerNationalId: `1197000100${String(idx + 1).padStart(2, '0')}`,
        externalExaminerToken: raw.externalExaminerToken,
        externalExaminerStatus: examinerStatus,
        externalExaminerPreferredDate: examinerPrefDate,
        externalExaminerNotes: examinerNotes,
        form17Status: raw.form17Status,
        committeeStatus: 'active',
        sessionStatus: slot ? slot.status : null,
        roomId: slot ? slot.roomId : null,
        date: slot ? slot.date : null,
        startTime: slot ? slot.startTime : null,
        endTime: slot ? slot.endTime : null,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      })
      .onConflictDoNothing();

    await db
      .insert(authTokens)
      .values({
        id: `tok-ex-${raw.id}`,
        tokenHash: raw.externalExaminerToken,
        tokenType: 'external_examiner',
        userId: null,
        thesisId: raw.thesisId,
        anonymousCode: null,
        anonymousAlias: raw.externalExaminerName,
        status: examinerStatus === 'pending' ? 'pending' : 'submitted',
        payloadJson: JSON.stringify({
          assigneeUniversity: raw.externalExaminerUniversity,
          status: examinerStatus,
          preferredDate: examinerPrefDate,
          preferredDates: examinerPrefDate
            ? [{ date: examinerPrefDate, startTime: '09:30', endTime: '11:30' }]
            : [],
          notes: examinerNotes ?? '',
        }),
        expiresAt: addDaysIso(45),
        revokedAt: null,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      })
      .onConflictDoNothing();
  }

  // 5. Auth Tokens: Form 23 Blind Review Tokens
  for (const br of seed.blindReviews) {
    let assignedAt = br.assignedAt;
    let expiresAt = br.dueAt;

    if (br.token === 'blind-tok-2026-01') {
      assignedAt = addDaysIso(-12);
      expiresAt = addDaysIso(18);
    } else if (br.token === 'blind-tok-2026-02') {
      assignedAt = addDaysIso(-22);
      expiresAt = addDaysIso(8);
    } else if (br.token === 'blind-tok-2026-03') {
      assignedAt = addDaysIso(-40);
      expiresAt = addDaysIso(-10);
    }

    await db
      .insert(authTokens)
      .values({
        id: br.id,
        tokenHash: br.token,
        tokenType: 'blind_review',
        userId: null,
        thesisId: br.thesisId,
        anonymousCode: br.anonymousCode,
        anonymousAlias: br.reviewerAlias,
        status: br.status === 'overdue' ? 'expired' : br.status,
        payloadJson: JSON.stringify({
          recommendation: br.recommendation,
          comments: br.comments,
        }),
        expiresAt,
        revokedAt: null,
        createdAt: assignedAt,
        updatedAt: br.updatedAt,
      })
      .onConflictDoNothing();
  }

  const extraBlindReviews = [
    { id: 'br-05', thesisId: 'th-16', token: 'blind-tok-2026-05', anonymousCode: 'ZU-BLIND-2026-036', reviewerAlias: 'المحكم السري (هـ)' },
    { id: 'br-06', thesisId: 'th-21', token: 'blind-tok-2026-06', anonymousCode: 'ZU-BLIND-2026-031', reviewerAlias: 'المحكم السري (و)' },
    { id: 'br-07', thesisId: 'th-02', token: 'blind-tok-2026-07', anonymousCode: 'ZU-BLIND-2026-032', reviewerAlias: 'المحكم السري (ز)' },
  ];
  for (const extra of extraBlindReviews) {
    await db
      .insert(authTokens)
      .values({
        id: extra.id,
        tokenHash: extra.token,
        tokenType: 'blind_review',
        userId: null,
        thesisId: extra.thesisId,
        anonymousCode: extra.anonymousCode,
        anonymousAlias: extra.reviewerAlias,
        status: 'submitted',
        payloadJson: JSON.stringify({
          recommendation: 'accept_minor_revisions',
          comments: 'رسالة مستوفية للمعايير العلمية وتوصي اللجنة بالإجازة.',
        }),
        expiresAt: addDaysIso(-20),
        revokedAt: null,
        createdAt: addDaysIso(-50),
        updatedAt: addDaysIso(-25),
      })
      .onConflictDoNothing();
  }

  // 6. Notifications
  for (const notif of seed.notifications) {
    await db
      .insert(notifications)
      .values({
        id: notif.id,
        targetRoles: JSON.stringify(notif.targetRoles),
        title: notif.title,
        message: notif.body,
        type: JSON.stringify({
          category: notif.category,
          severity: notif.severity,
          href: notif.href,
        }),
        isRead: notif.read,
        createdAt: notif.createdAt,
      })
      .onConflictDoNothing();
  }

  // 7. System Ops: Settings + 15 Rooms + Audit Logs
  await db
    .insert(systemOps)
    .values({
      id: 'setting-singleton',
      recordType: 'setting',
      refKey: 'singleton',
      actorId: 'fac-01',
      entityType: 'system_settings',
      entityId: 'singleton',
      status: 'active',
      payloadJson: JSON.stringify({
        activeSemester: seed.settings.activeSemester,
        nationalCap: seed.settings.nationalSupervisionCap,
        blindReviewDays: seed.settings.blindReviewWindowDays,
        weightSim: Math.round(seed.settings.matchingWeights.w1 * 100),
        weightPref: Math.round(seed.settings.matchingWeights.w2 * 100),
        weightLoad: Math.round(seed.settings.matchingWeights.w3 * 100),
        universityHeader: seed.settings.pdfHeaderUniversity,
        facultyHeader: seed.settings.pdfHeaderFaculty,
        departmentHeader: seed.settings.pdfHeaderDepartment,
      }),
      createdAt: seed.settings.updatedAt,
      updatedAt: seed.settings.updatedAt,
    })
    .onConflictDoNothing();

  for (let i = 0; i < seed.rooms.length; i += 1) {
    const room = seed.rooms[i];
    if (!room) continue;
    const code = ROOM_CODES[i] ?? `R${100 + i}`;
    await db
      .insert(systemOps)
      .values({
        id: room.id,
        recordType: 'room',
        refKey: code,
        actorId: 'fac-01',
        entityType: 'room',
        entityId: room.id,
        status: room.status === 'available' ? 'available' : 'maintenance',
        payloadJson: JSON.stringify({
          code,
          name: room.name,
          building: room.building,
          capacity: room.capacity,
          hasProjector: room.hasProjector,
          hasVideoConf: room.hasVideoConf,
          isAvailable: room.status === 'available',
        }),
        createdAt: room.createdAt,
        updatedAt: room.updatedAt,
      })
      .onConflictDoNothing();
  }

  for (const log of seed.auditLogs) {
    await db
      .insert(systemOps)
      .values({
        id: log.id,
        recordType: 'audit',
        refKey: null,
        actorId: log.actorRole === 'coordinator' ? 'fac-01' : null,
        entityType: log.entityType,
        entityId: log.entityId,
        status: 'logged',
        payloadJson: JSON.stringify({
          actorName: log.actorName,
          actorRole: log.actorRole,
          action: log.action,
          details: log.details,
        }),
        createdAt: log.timestamp || nowIso,
        updatedAt: log.timestamp || nowIso,
      })
      .onConflictDoNothing();
  }

  if (sqlite) {
    const fkViolations = sqlite.query('PRAGMA foreign_key_check;').all();
    if (fkViolations.length > 0) {
      throw new Error(`Foreign key check failed after seeding: ${JSON.stringify(fkViolations)}`);
    }
  }

  const usersRow = db.select({ cnt: sql<number>`count(*)` }).from(users).get();
  const facultyRow = db
    .select({ cnt: sql<number>`count(*)` })
    .from(users)
    .where(sql`${users.role} IN ('coordinator', 'faculty')`)
    .get();
  const roomsRow = db
    .select({ cnt: sql<number>`count(*)` })
    .from(systemOps)
    .where(sql`${systemOps.recordType} = 'room'`)
    .get();
  const thesesRow = db.select({ cnt: sql<number>`count(*)` }).from(theses).get();
  const defensesRow = db.select({ cnt: sql<number>`count(*)` }).from(defenses).get();
  const tokensRow = db.select({ cnt: sql<number>`count(*)` }).from(authTokens).get();

  const usersCount = Number(usersRow?.cnt ?? 0);
  const facultyCount = Number(facultyRow?.cnt ?? 0);

  return {
    usersCount,
    facultyCount,
    studentsCount: usersCount - facultyCount,
    roomsCount: Number(roomsRow?.cnt ?? 0),
    thesesCount: Number(thesesRow?.cnt ?? 0),
    defensesCount: Number(defensesRow?.cnt ?? 0),
    authTokensCount: Number(tokensRow?.cnt ?? 0),
  };
}

export async function resetAndReseedDatabase(db: MasarDb, sqlite?: Database): Promise<SeedSummary> {
  await db.delete(thesisComments);
  await db.delete(thesisVersions);
  await db.delete(academicForms);
  await db.delete(defenses);
  await db.delete(authTokens);
  await db.delete(notifications);
  await db.delete(systemOps);
  await db.delete(theses);
  await db.delete(users);
  return seedDatabase(db, sqlite);
}

if (import.meta.main) {
  const normalized = DEFAULT_DB_PATH.startsWith('file:')
    ? DEFAULT_DB_PATH.slice(5)
    : DEFAULT_DB_PATH;
  if (normalized !== ':memory:') {
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(`${normalized}${suffix}`)) {
        fs.unlinkSync(`${normalized}${suffix}`);
      }
    }
  }
  const bundle = createDatabase(DEFAULT_DB_PATH);
  applySchemaDdl(bundle.sqlite);
  const summary = await seedDatabase(bundle.db, bundle.sqlite);
  console.log('[db:seed] University of Zawia MASAR 9-table seed complete:', summary);
  bundle.sqlite.close();
}
