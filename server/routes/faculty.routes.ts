import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  updateExternalQuotaInputSchema,
  updateProfileInputSchema,
} from '../../src/domain/validation';
import type { MasarAuth } from '../auth';
import type { MasarDb } from '../db';
import { users } from '../db/schema';
import { MasarHttpError, parseBodyOrThrow } from '../lib/errors';
import {
  getFacultyAccessibleStudentIds,
  requireAuth,
  requireRole,
} from '../middleware/auth';
import {
  getFacultyDTOById,
  getNationalCap,
  getStudentDTOById,
  listFacultyDTOs,
  listStudentDTOs,
  recordAuditLog,
} from '../services/dto.service';
import { updateExternalQuotaAtomic } from '../services/supervision.service';

function sanitizeFacultyForPeer(fac: ReturnType<typeof listFacultyDTOs>[number]) {
  const {
    localActiveCount: _local,
    externalActiveCount: _ext,
    externalUniversities: _unis,
    ...rest
  } = fac;
  return rest;
}

export function registerFacultyRoutes(
  app: FastifyInstance,
  db: MasarDb,
  auth: MasarAuth
): void {
  app.get('/api/faculty', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const list = listFacultyDTOs(db);
    if (actor.role === 'coordinator') {
      return reply.status(200).send(list);
    }
    if (actor.role === 'faculty') {
      return reply.status(200).send(list.map(sanitizeFacultyForPeer));
    }
    return reply.status(200).send(
      list.map((f) => ({
        ...f,
        externalUniversities: [],
      }))
    );
  });

  app.get('/api/faculty/me/quota', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
    const fac = getFacultyDTOById(db, actor.id);
    if (!fac) {
      throw new MasarHttpError(404, 'FACULTY_NOT_FOUND', 'لم يتم العثور على ملف عضو هيئة التدريس.');
    }
    const maxCap = getNationalCap(db);
    const totalLoad = fac.localActiveCount + fac.externalActiveCount;
    const quotaStatus =
      totalLoad >= maxCap ? 'full_cap' : totalLoad >= maxCap - 1 ? 'near_cap' : 'available';
    return reply.status(200).send({
      ...fac,
      zawiaLoad: fac.localActiveCount,
      externalLoad: fac.externalActiveCount,
      totalLoad,
      maxCap,
      quotaStatus,
    });
  });

  app.get<{ Params: { id: string } }>('/api/faculty/:id', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const fac = getFacultyDTOById(db, request.params.id);
    if (!fac) {
      throw new MasarHttpError(404, 'FACULTY_NOT_FOUND', 'لم يتم العثور على عضو هيئة التدريس.');
    }
    if (actor.role === 'faculty' && request.params.id !== actor.id) {
      return reply.status(200).send(sanitizeFacultyForPeer(fac));
    }
    return reply.status(200).send(fac);
  });

  app.patch<{ Params: { id: string } }>(
    '/api/faculty/:id/external-quota',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
      if (actor.role === 'faculty' && actor.id !== request.params.id) {
        throw new MasarHttpError(
          403,
          'FORBIDDEN',
          'لا يمكنك تعديل النصاب الخارجي لعضو هيئة تدريس آخر.'
        );
      }

      const body = parseBodyOrThrow(updateExternalQuotaInputSchema, request.body);
      updateExternalQuotaAtomic(db, {
        facultyId: request.params.id,
        externalActiveCount: body.externalActiveCount,
        externalUniversities: body.externalUniversities ?? [],
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });

      const updated = getFacultyDTOById(db, request.params.id);
      if (!updated) {
        throw new MasarHttpError(404, 'FACULTY_NOT_FOUND', 'لم يتم العثور على عضو هيئة التدريس.');
      }
      return reply.status(200).send(updated);
    }
  );

  app.patch<{ Params: { id: string } }>(
    '/api/faculty/:id/self-profile',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
      if (actor.role === 'faculty' && actor.id !== request.params.id) {
        throw new MasarHttpError(403, 'FORBIDDEN', 'لا تملك صلاحية تعديل ملف عضو آخر.');
      }
      const body = parseBodyOrThrow(updateProfileInputSchema, request.body);

      if (body.specializations && (body.specializations.length < 3 || body.specializations.length > 5)) {
        throw new MasarHttpError(
          400,
          'VALIDATION_ERROR',
          'يرجى تحديد من 3 إلى 5 وسوم تخصصية دقيقة.',
          { specializations: 'يرجى تحديد من 3 إلى 5 وسوم تخصصية.' }
        );
      }

      if (body.externalActiveCount !== undefined) {
        updateExternalQuotaAtomic(db, {
          facultyId: request.params.id,
          externalActiveCount: body.externalActiveCount,
          externalUniversities: body.externalUniversities ?? [],
          actor: { id: actor.id, name: actor.fullName, role: actor.role },
        });
      }

      const existing = db.select().from(users).where(eq(users.id, request.params.id)).get();
      if (!existing) {
        throw new MasarHttpError(404, 'FACULTY_NOT_FOUND', 'لم يتم العثور على عضو هيئة التدريس.');
      }

      db.update(users)
        .set({
          whatsapp: body.whatsapp ?? body.phone ?? existing.whatsapp,
          specializationTags: body.specializations
            ? JSON.stringify(body.specializations)
            : existing.specializationTags,
          bio: body.bio !== undefined ? body.bio : existing.bio,
          updatedAt: new Date(),
        })
        .where(eq(users.id, request.params.id))
        .run();

      recordAuditLog(db, {
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'FACULTY_SELF_PROFILE_UPDATED',
        entityType: 'faculty',
        entityId: request.params.id,
        details: `تحديث الملف الأكاديمي لعضو هيئة التدريس ${request.params.id}.`,
      });

      const updated = getFacultyDTOById(db, request.params.id);
      if (!updated) {
        throw new MasarHttpError(404, 'FACULTY_NOT_FOUND', 'لم يتم العثور على عضو هيئة التدريس.');
      }
      return reply.status(200).send(updated);
    }
  );

  app.get('/api/students', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
    const allStudents = listStudentDTOs(db);
    if (actor.role === 'coordinator') {
      return reply.status(200).send(allStudents);
    }
    const allowedIds = getFacultyAccessibleStudentIds(db, actor.id);
    return reply.status(200).send(allStudents.filter((s) => allowedIds.has(s.id)));
  });

  app.get<{ Params: { id: string } }>('/api/students/:id', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    if (actor.role === 'student' && actor.id !== request.params.id) {
      throw new MasarHttpError(403, 'FORBIDDEN_OWNER', 'لا يمكنك الاطلاع على بيانات طالب آخر.');
    }
    if (actor.role === 'faculty') {
      const allowedIds = getFacultyAccessibleStudentIds(db, actor.id);
      if (!allowedIds.has(request.params.id)) {
        throw new MasarHttpError(403, 'FORBIDDEN_OWNER', 'لا يمكنك الاطلاع على بيانات طالب غير مسند إليك.');
      }
    }
    const stu = getStudentDTOById(db, request.params.id);
    if (!stu) {
      throw new MasarHttpError(404, 'STUDENT_NOT_FOUND', 'لم يتم العثور على سجل الطالب.');
    }
    return reply.status(200).send(stu);
  });
}
