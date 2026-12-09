import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { DemoRole, MasarDatabaseState, PersonalDocument } from '../../src/domain/schemas';
import {
  importCsvRecordsInputSchema,
  updateSystemSettingsInputSchema,
} from '../../src/domain/validation';
import type { MasarAuth } from '../auth';
import type { MasarDb } from '../db';
import { notifications, systemOps, users } from '../db/schema';
import { DEFAULT_DEMO_PASSWORD, resetAndReseedDatabase } from '../db/seed';
import { MasarHttpError, parseBodyOrThrow } from '../lib/errors';
import { requireAuth, requireRole } from '../middleware/auth';
import {
  getSystemSettingsDTO,
  getUserPreferencesDTO,
  listAuditLogDTOs,
  listBlindReviewDTOs,
  listCommitteeDTOs,
  listFacultyDTOs,
  listForm19DTOs,
  listMatchRecommendationDTOs,
  listNotificationDTOs,
  listRoomDTOs,
  listScheduleSlotDTOs,
  listStudentDTOs,
  listThesisDTOs,
  mapAsyncJobDTO,
  recordAuditLog,
  safeJsonParse,
} from '../services/dto.service';

export function registerAdminRoutes(
  app: FastifyInstance,
  db: MasarDb,
  auth: MasarAuth
): void {
  app.get('/api/settings', async (request, reply) => {
    await requireAuth(auth, db, request);
    return reply.status(200).send(getSystemSettingsDTO(db));
  });

  app.get('/api/admin/settings', async (request, reply) => {
    await requireRole(auth, db, request, ['coordinator']);
    return reply.status(200).send(getSystemSettingsDTO(db));
  });

  app.patch('/api/admin/settings', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(updateSystemSettingsInputSchema, request.body);

    const { w1, w2, w3 } = body.matchingWeights;
    const isNormalizedUnit = w1 <= 1 && w2 <= 1 && w3 <= 1 && Math.abs(w1 + w2 + w3 - 1) <= 0.005;
    const weightSim = isNormalizedUnit ? Math.round(w1 * 100) : Math.round(w1);
    const weightPref = isNormalizedUnit ? Math.round(w2 * 100) : Math.round(w2);
    const weightLoad = isNormalizedUnit ? Math.round(w3 * 100) : Math.round(w3);

    const nowIso = new Date().toISOString();
    const before = getSystemSettingsDTO(db);
    const payloadJson = JSON.stringify({
      activeSemester: body.activeSemester,
      nationalCap: body.nationalSupervisionCap,
      blindReviewDays: body.blindReviewWindowDays,
      weightSim,
      weightPref,
      weightLoad,
      universityHeader: body.pdfHeaderUniversity,
      facultyHeader: body.pdfHeaderFaculty,
      departmentHeader: body.pdfHeaderDepartment,
    });

    const existing = db
      .select({ id: systemOps.id })
      .from(systemOps)
      .where(and(eq(systemOps.recordType, 'setting'), eq(systemOps.refKey, 'singleton')))
      .get();

    if (existing) {
      db.update(systemOps)
        .set({ payloadJson, actorId: actor.id, updatedAt: nowIso })
        .where(eq(systemOps.id, existing.id))
        .run();
    } else {
      db.insert(systemOps)
        .values({
          id: 'setting-singleton',
          recordType: 'setting',
          refKey: 'singleton',
          actorId: actor.id,
          entityType: 'system_settings',
          entityId: 'singleton',
          status: 'active',
          payloadJson,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();
    }

    const updated = getSystemSettingsDTO(db);

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'SYSTEM_SETTINGS_UPDATED',
      entityType: 'system_settings',
      entityId: 'singleton',
      details: `تحديث ثوابت النظام: السقف الوطني ${updated.nationalSupervisionCap}، مهلة نموذج 23: ${updated.blindReviewWindowDays} يوماً.`,
      beforeJson: before,
      afterJson: updated,
    });

    return reply.status(200).send(updated);
  });

  app.post('/api/admin/import-csv', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(importCsvRecordsInputSchema, request.body);

    const now = new Date();
    const nowIso = now.toISOString();
    let importedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];

    if (body.target === 'rooms') {
      for (const row of body.rows) {
        const name = row.name?.trim();
        if (!name) {
          skippedCount += 1;
          errors.push('صف قاعة بدون اسم صالح.');
          continue;
        }
        const id = `room-${crypto.randomUUID().slice(0, 8)}`;
        const code = row.code?.trim() || `RM-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
        const capacity = Math.max(5, Number.parseInt(row.capacity ?? '25', 10) || 25);
        db.insert(systemOps)
          .values({
            id,
            recordType: 'room',
            refKey: code,
            actorId: actor.id,
            entityType: 'room',
            entityId: id,
            status: 'available',
            payloadJson: JSON.stringify({
              code,
              name,
              building: row.building?.trim() || 'مبنى كلية تقنية المعلومات',
              capacity,
              hasProjector: row.hasProjector !== 'false',
              hasVideoConf: row.hasVideoConf === 'true',
              isAvailable: true,
            }),
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .onConflictDoNothing()
          .run();
        importedCount += 1;
      }
    } else if (body.target === 'faculty') {
      const pwHash = await Bun.password.hash(DEFAULT_DEMO_PASSWORD);
      for (const row of body.rows) {
        const fullName = row.fullName?.trim();
        const email = row.email?.trim().toLowerCase();
        if (!fullName || !email || !email.includes('@')) {
          skippedCount += 1;
          errors.push(`تخطي سجل عضو تدريس غير مكتمل (${fullName ?? 'بدون اسم'}).`);
          continue;
        }
        const existing = db.select({ id: users.id }).from(users).where(eq(users.email, email)).get();
        if (existing) {
          skippedCount += 1;
          continue;
        }
        const id = `fac-${crypto.randomUUID().slice(0, 8)}`;
        db.insert(users)
          .values({
            id,
            name: fullName,
            fullName,
            email,
            emailVerified: true,
            passwordHash: pwHash,
            role: 'faculty',
            academicDegree: row.rank?.trim() || 'أستاذ مساعد',
            department: row.department?.trim() || 'قسم هندسة البرمجيات',
            whatsapp: row.phone?.trim() || '+218910000000',
            isActive: true,
            specializationTags: JSON.stringify(['هندسة البرمجيات', 'نظم المعلومات', 'تحليل البيانات']),
            externalSupervisionsCount: 0,
            externalUniversities: '[]',
            maxCap: 7,
            isCoordinator: false,
            isAvailableForNew: true,
            documentsJson: '[]',
            createdAt: now,
            updatedAt: now,
          })
          .run();
        importedCount += 1;
      }
    } else {
      const pwHash = await Bun.password.hash(DEFAULT_DEMO_PASSWORD);
      for (const row of body.rows) {
        const fullName = row.fullName?.trim();
        const email = row.email?.trim().toLowerCase();
        if (!fullName || !email || !email.includes('@')) {
          skippedCount += 1;
          errors.push(`تخطي سجل طالب غير مكتمل (${fullName ?? 'بدون اسم'}).`);
          continue;
        }
        const existing = db.select({ id: users.id }).from(users).where(eq(users.email, email)).get();
        if (existing) {
          skippedCount += 1;
          continue;
        }
        const id = `stu-${crypto.randomUUID().slice(0, 8)}`;
        db.insert(users)
          .values({
            id,
            name: fullName,
            fullName,
            email,
            emailVerified: true,
            passwordHash: pwHash,
            role: 'student',
            academicDegree: 'طالب دراسات عليا',
            department: row.track?.trim() || 'هندسة البرمجيات',
            whatsapp: row.phone?.trim() || '+218920000000',
            registrationNumber: row.registrationNumber?.trim() || `ZU-${Date.now().toString().slice(-6)}`,
            enrollmentSemester: 'خريف 2026',
            gpa: 3.5,
            isActive: true,
            documentsJson: '[]',
            createdAt: now,
            updatedAt: now,
          })
          .run();
        importedCount += 1;
      }
    }

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'CSV_IMPORTED',
      entityType: body.target,
      entityId: body.target,
      details: `استيراد ${importedCount} سجل إلى ${body.target} (تخطي ${skippedCount}).`,
    });

    return reply.status(200).send({ importedCount, skippedCount, errors });
  });

  app.post('/api/admin/reset-demo', async (request, reply) => {
    await requireRole(auth, db, request, ['coordinator']);
    await resetAndReseedDatabase(db);
    return reply.status(200).send(buildSnapshotDTO(db));
  });

  app.get('/api/audit-logs', async (request, reply) => {
    await requireRole(auth, db, request, ['coordinator']);
    return reply.status(200).send(listAuditLogDTOs(db));
  });

  app.get('/api/notifications', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    return reply.status(200).send(listNotificationDTOs(db, actor.role));
  });

  app.patch<{ Params: { id: string } }>('/api/notifications/:id/read', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const notif = db.select().from(notifications).where(eq(notifications.id, request.params.id)).get();
    if (notif) {
      const targetRoles = safeJsonParse<DemoRole[]>(notif.targetRoles, []);
      if (actor.role !== 'coordinator' && !targetRoles.includes(actor.role)) {
        throw new MasarHttpError(403, 'FORBIDDEN_ROLE', 'لا تملك صلاحية تعديل هذا الإشعار.');
      }
      db.update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.id, request.params.id))
        .run();
    }
    return reply.status(200).send({ success: true });
  });

  app.post('/api/notifications/read-all', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const list = listNotificationDTOs(db, actor.role);
    for (const n of list) {
      db.update(notifications).set({ isRead: true }).where(eq(notifications.id, n.id)).run();
    }
    return reply.status(200).send({ success: true });
  });

  app.get('/api/snapshot', async (request, reply) => {
    await requireRole(auth, db, request, ['coordinator']);
    return reply.status(200).send(buildSnapshotDTO(db));
  });
}

function buildSnapshotDTO(db: MasarDb): MasarDatabaseState {
  const userRows = db.select().from(users).all();
  const prefsRecord: MasarDatabaseState['userPreferences'] = {};
  const allDocs: PersonalDocument[] = [];
  for (const u of userRows) {
    prefsRecord[u.id] = getUserPreferencesDTO(db, u.id);
    const docs = safeJsonParse<PersonalDocument[]>(u.documentsJson, []);
    allDocs.push(...docs);
  }
  const jobs = db
    .select()
    .from(systemOps)
    .where(eq(systemOps.recordType, 'job'))
    .all()
    .map(mapAsyncJobDTO);

  return {
    version: '1.0.0',
    updatedAt: new Date().toISOString(),
    settings: getSystemSettingsDTO(db),
    faculty: listFacultyDTOs(db),
    students: listStudentDTOs(db),
    theses: listThesisDTOs(db),
    blindReviews: listBlindReviewDTOs(db),
    committees: listCommitteeDTOs(db),
    form19Availability: listForm19DTOs(db),
    rooms: listRoomDTOs(db),
    scheduleSlots: listScheduleSlotDTOs(db),
    matchRecommendations: listMatchRecommendationDTOs(db),
    asyncJobs: jobs,
    auditLogs: listAuditLogDTOs(db),
    userPreferences: prefsRecord,
    userDocuments: allDocs,
    notifications: listNotificationDTOs(db),
  };
}
