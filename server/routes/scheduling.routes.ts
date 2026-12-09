import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  createDefenseSessionInputSchema,
  saveCommitteeForm17InputSchema,
  submitForm19AvailabilityInputSchema,
} from '../../src/domain/validation';
import { generateSecureToken, type MasarAuth } from '../auth';
import type { MasarDb } from '../db';
import {
  academicForms,
  authTokens,
  defenses,
  systemOps,
  theses,
} from '../db/schema';
import { MasarHttpError, parseBodyOrThrow } from '../lib/errors';
import {
  assertCanCreateCommittee,
  loadThesisInvariantSnapshot,
} from '../domain/stateMachine';
import {
  getFacultyAccessibleThesisIds,
  requireAuth,
  requireRole,
} from '../middleware/auth';
import {
  listCommitteeDTOs,
  listForm19DTOs,
  listMatchRecommendationDTOs,
  listRoomDTOs,
  listScheduleSlotDTOs,
  mapAsyncJobDTO,
  mapDefenseToCommitteeDTO,
  recordAuditLog,
} from '../services/dto.service';
import { startSmartMatchingJobService } from '../services/matching.service';
import {
  createDefenseSessionAtomic,
  startSchedulingJobService,
} from '../services/scheduling.service';

export function registerSchedulingRoutes(
  app: FastifyInstance,
  db: MasarDb,
  auth: MasarAuth
): void {
  app.get('/api/committees', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    let list = listCommitteeDTOs(db);
    if (actor.role === 'student') {
      const ownThesisIds = new Set(
        db
          .select({ id: theses.id })
          .from(theses)
          .where(eq(theses.studentId, actor.id))
          .all()
          .map((t) => t.id)
      );
      list = list.filter((c) => ownThesisIds.has(c.thesisId));
    } else if (actor.role === 'faculty') {
      const accessibleThesisIds = getFacultyAccessibleThesisIds(db, actor.id);
      list = list.filter(
        (c) =>
          accessibleThesisIds.has(c.thesisId) ||
          c.chairId === actor.id ||
          c.supervisorId === actor.id ||
          c.internalExaminerId === actor.id
      );
    }

    if (actor.role !== 'coordinator') {
      return reply.status(200).send(
        list.map((c) => {
          const { externalExaminerToken: _redacted, ...rest } = c;
          return rest;
        })
      );
    }
    return reply.status(200).send(list);
  });

  app.post('/api/committees', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(saveCommitteeForm17InputSchema, request.body);

    const thesisRow = db.select().from(theses).where(eq(theses.id, body.thesisId)).get();
    if (!thesisRow) {
      throw new MasarHttpError(404, 'THESIS_NOT_FOUND', 'لم يتم العثور على الرسالة العلمية.');
    }

    const nowIso = new Date().toISOString();
    const id = body.id ?? `com-${crypto.randomUUID().slice(0, 8)}`;
    const token = generateSecureToken();

    const createdRow = db.transaction((tx) => {
      const snapshot = loadThesisInvariantSnapshot(tx, body.thesisId);
      assertCanCreateCommittee(snapshot, {
        chairId: body.chairId,
        internalExaminerId: body.internalExaminerId,
      });
      const authoritativeSupervisorId = snapshot.thesis.primarySupervisorId!;

      const row = tx
        .insert(defenses)
        .values({
          id,
          thesisId: body.thesisId,
          type: 'defense',
          chairId: body.chairId,
          supervisorId: authoritativeSupervisorId,
          internalExaminerId: body.internalExaminerId,
          externalExaminerName: body.externalExaminerName,
          externalExaminerUniversity: body.externalExaminerUniversity,
          externalExaminerNationalId: body.externalExaminerNationalId ?? null,
          externalExaminerToken: token,
          externalExaminerStatus: 'pending',
          externalExaminerPreferredDate: null,
          externalExaminerNotes: null,
          form17Status: body.form17Status,
          committeeStatus: 'active',
          sessionStatus: null,
          roomId: null,
          date: null,
          startTime: null,
          endTime: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .returning()
        .get();

      tx.insert(authTokens)
        .values({
          id: `tok-ex-${id}`,
          tokenHash: token,
          tokenType: 'external_examiner',
          userId: null,
          thesisId: body.thesisId,
          anonymousCode: null,
          anonymousAlias: body.externalExaminerName,
          status: 'pending',
          payloadJson: JSON.stringify({
            assigneeUniversity: body.externalExaminerUniversity,
          }),
          expiresAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString(),
          revokedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();

      return row;
    });

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COMMITTEE_FORM17_SAVED',
      entityType: 'committee',
      entityId: id,
      details: `اعتماد لجنة المناقشة (نموذج 17) للرسالة ${thesisRow.code} وتوليد رابط الممتحن الخارجي.`,
    });

    return reply.status(201).send(mapDefenseToCommitteeDTO(createdRow));
  });

  app.get('/api/form19', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
    const list = listForm19DTOs(db);
    if (actor.role === 'faculty') {
      return reply.status(200).send(list.filter((f) => f.facultyId === actor.id));
    }
    return reply.status(200).send(list);
  });

  app.post('/api/form19', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
    const { facultyId: requestedFacultyId, ...body } = parseBodyOrThrow(
      submitForm19AvailabilityInputSchema,
      request.body
    );

    if (actor.role === 'faculty' && requestedFacultyId && requestedFacultyId !== actor.id) {
      throw new MasarHttpError(
        403,
        'FORBIDDEN_OWNER',
        'لا يمكنك تقديم تفضيلات نموذج 19 باسم عضو هيئة تدريس آخر.'
      );
    }
    const effectiveFacultyId = actor.role === 'faculty' ? actor.id : requestedFacultyId;

    const nowIso = new Date().toISOString();
    const id = `f19-${crypto.randomUUID().slice(0, 8)}`;
    const payloadJson = JSON.stringify({ preferredDates: body.preferredDates });

    // Upsert using partial unique index on (thesis_id, faculty_id) WHERE form_type = 'form19'
    const existing = db
      .select({ id: academicForms.id })
      .from(academicForms)
      .where(
        and(
          eq(academicForms.thesisId, body.thesisId),
          eq(academicForms.facultyId, effectiveFacultyId),
          eq(academicForms.formType, 'form19')
        )
      )
      .get();

    const effectiveId = existing?.id ?? id;
    if (existing) {
      db.update(academicForms)
        .set({ payloadJson, updatedAt: nowIso })
        .where(eq(academicForms.id, existing.id))
        .run();
    } else {
      db.insert(academicForms)
        .values({
          id: effectiveId,
          formType: 'form19',
          thesisId: body.thesisId,
          facultyId: effectiveFacultyId,
          semester: null,
          decision: null,
          payloadJson,
          notes: '',
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();
    }

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'FORM19_SUBMITTED',
      entityType: 'form19',
      entityId: effectiveId,
      details: `تسجيل تفضيلات المواعيد (نموذج 19) للرسالة ${body.thesisId}.`,
    });

    return reply.status(201).send({
      id: effectiveId,
      facultyId: effectiveFacultyId,
      thesisId: body.thesisId,
      preferredDates: body.preferredDates,
      submittedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });

  app.get('/api/rooms', async (request, reply) => {
    await requireAuth(auth, db, request);
    return reply.status(200).send(listRoomDTOs(db));
  });

  app.get('/api/schedule-slots', async (request, reply) => {
    await requireAuth(auth, db, request);
    return reply.status(200).send(listScheduleSlotDTOs(db));
  });

  app.post('/api/defense-sessions', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(createDefenseSessionInputSchema, request.body);

    const created = createDefenseSessionAtomic(db, {
      thesisId: body.thesisId,
      roomId: body.roomId,
      committeeId: body.committeeId,
      date: body.date,
      startTime: body.startTime,
      endTime: body.endTime,
      status: body.status ?? 'confirmed',
      actor: { id: actor.id, name: actor.fullName, role: actor.role },
    });

    return reply.status(201).send(created);
  });

  app.post<{ Body: { thesisId?: string } | undefined }>(
    '/api/matching/run',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator']);
      const thesisId =
        request.body && typeof request.body === 'object' && 'thesisId' in request.body
          ? (request.body as { thesisId?: string }).thesisId
          : undefined;

      const job = startSmartMatchingJobService(db, thesisId, {
        id: actor.id,
        name: actor.fullName,
        role: actor.role,
      });

      return reply.status(202).send(job);
    }
  );

  app.post('/api/scheduling/run', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const job = startSchedulingJobService(db, {
      id: actor.id,
      name: actor.fullName,
      role: actor.role,
    });
    return reply.status(202).send(job);
  });

  app.get<{ Params: { id: string } }>('/api/jobs/:id', async (request, reply) => {
    await requireRole(auth, db, request, ['coordinator']);
    const row = db
      .select()
      .from(systemOps)
      .where(and(eq(systemOps.id, request.params.id), eq(systemOps.recordType, 'job')))
      .get();
    if (!row) {
      throw new MasarHttpError(404, 'JOB_NOT_FOUND', 'لم يتم العثور على المهمة غير المتزامنة.');
    }
    return reply.status(200).send(mapAsyncJobDTO(row));
  });

  app.get<{ Querystring: { thesisId?: string } }>(
    '/api/match-recommendations',
    async (request, reply) => {
      await requireRole(auth, db, request, ['coordinator']);
      return reply.status(200).send(listMatchRecommendationDTOs(db, request.query.thesisId));
    }
  );
}
