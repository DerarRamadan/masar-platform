import { and, eq, inArray, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  createCoordinatorFacultySchema,
  createCoordinatorRoomSchema,
  createCoordinatorStudentSchema,
  toggleActiveStatusSchema,
  updateCoordinatorFacultySchema,
  updateCoordinatorRoomSchema,
  updateCoordinatorStudentSchema,
} from '../../src/domain/validation';
import type { MasarAuth } from '../auth';
import type { MasarDb } from '../db';
import { defenses, systemOps, theses, users } from '../db/schema';
import { MasarHttpError, parseBodyOrThrow } from '../lib/errors';
import { requireRole } from '../middleware/auth';
import {
  getFacultyDTOById,
  getNationalCap,
  getStudentDTOById,
  mapRoomOpDTO,
  recordAuditLog,
  safeJsonParse,
} from '../services/dto.service';
import { countActiveSupervisionsTx } from '../services/supervision.service';

export function registerCoordinatorRoutes(
  app: FastifyInstance,
  db: MasarDb,
  auth: MasarAuth
): void {
  // --------------------------------------------------------------------------
  // FACULTY CRUD
  // --------------------------------------------------------------------------
  app.post('/api/coordinator/faculty', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(createCoordinatorFacultySchema, request.body);

    const existingEmail = db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, body.email.toLowerCase()))
      .get();
    if (existingEmail) {
      throw new MasarHttpError(
        409,
        'EMAIL_ALREADY_IN_USE',
        'البريد الإلكتروني الجامعي مستخدم بالفعل لحساب آخر.',
        { email: 'البريد الإلكتروني مستخدم بالفعل.' }
      );
    }

    const nationalCap = getNationalCap(db);
    if (body.externalQuota > nationalCap) {
      throw new MasarHttpError(
        422,
        'NATIONAL_SUPERVISION_CAP_EXCEEDED',
        `النصاب الخارجي (${body.externalQuota}) يتجاوز السقف الوطني المسموح (${nationalCap}).`,
        { externalQuota: `الحد الأقصى المسموح هو ${nationalCap}.` }
      );
    }

    const pwHash = await Bun.password.hash(body.initialPassword);
    const id = `fac-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date();

    db.insert(users)
      .values({
        id,
        name: body.fullName,
        fullName: body.fullName,
        email: body.email.toLowerCase(),
        emailVerified: true,
        passwordHash: pwHash,
        role: 'faculty',
        academicDegree: body.academicRank,
        department: body.department ?? 'قسم هندسة البرمجيات',
        whatsapp: body.whatsapp ?? '+218910000000',
        isActive: true,
        specializationTags: JSON.stringify(body.specializations),
        externalSupervisionsCount: body.externalQuota,
        externalUniversities: JSON.stringify(body.externalUniversities ?? []),
        bio: body.bio ?? null,
        maxCap: nationalCap,
        isCoordinator: false,
        isAvailableForNew: body.externalQuota < nationalCap,
        documentsJson: '[]',
        createdAt: now,
        updatedAt: now,
      })
      .run();

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COORDINATOR_FACULTY_CREATED',
      entityType: 'faculty',
      entityId: id,
      details: `إضافة عضو هيئة التدريس ${body.fullName} (${body.email}) بنصاب خارجي ${body.externalQuota}/${nationalCap}.`,
    });

    return reply.status(201).send(getFacultyDTOById(db, id));
  });

  app.patch<{ Params: { id: string } }>('/api/coordinator/faculty/:id', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(updateCoordinatorFacultySchema, request.body);

    db.transaction((tx) => {
      const userRow = tx
        .select()
        .from(users)
        .where(and(eq(users.id, request.params.id), inArray(users.role, ['coordinator', 'faculty'])))
        .get();

      if (!userRow) {
        throw new MasarHttpError(404, 'FACULTY_NOT_FOUND', 'لم يتم العثور على عضو هيئة التدريس.');
      }

      const nationalCap = getNationalCap(db);
      const { zawiaCount } = countActiveSupervisionsTx(tx, request.params.id);
      const nextExternalQuota = body.externalQuota ?? userRow.externalSupervisionsCount;
      const projectedTotal = zawiaCount + nextExternalQuota;

      if (projectedTotal > nationalCap) {
        const msg = `تجاوز السقف الوطني للإشراف (${projectedTotal}/${nationalCap}): (${zawiaCount} جامعة الزاوية + ${nextExternalQuota} جامعات أخرى).`;
        throw new MasarHttpError(422, 'NATIONAL_SUPERVISION_CAP_EXCEEDED', msg, {
          externalQuota: msg,
        });
      }

      const nextUniversities =
        body.externalUniversities ?? safeJsonParse<string[]>(userRow.externalUniversities, []);

      tx.update(users)
        .set({
          name: body.fullName ?? userRow.name,
          fullName: body.fullName ?? userRow.fullName,
          academicDegree: body.academicRank ?? userRow.academicDegree,
          department: body.department ?? userRow.department,
          whatsapp: body.whatsapp ?? userRow.whatsapp,
          specializationTags: body.specializations
            ? JSON.stringify(body.specializations)
            : userRow.specializationTags,
          externalSupervisionsCount: nextExternalQuota,
          externalUniversities: JSON.stringify(nextUniversities),
          bio: body.bio !== undefined ? body.bio : userRow.bio,
          isAvailableForNew: userRow.isActive && projectedTotal < nationalCap,
          updatedAt: new Date(),
        })
        .where(eq(users.id, request.params.id))
        .run();
    });

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COORDINATOR_FACULTY_UPDATED',
      entityType: 'faculty',
      entityId: request.params.id,
      details: `تحديث بيانات عضو هيئة التدريس ${request.params.id}.`,
    });

    return reply.status(200).send(getFacultyDTOById(db, request.params.id));
  });

  app.patch<{ Params: { id: string } }>(
    '/api/coordinator/faculty/:id/status',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator']);
      const body = parseBodyOrThrow(toggleActiveStatusSchema, request.body);

      const userRow = db
        .select()
        .from(users)
        .where(and(eq(users.id, request.params.id), inArray(users.role, ['coordinator', 'faculty'])))
        .get();
      if (!userRow) {
        throw new MasarHttpError(404, 'FACULTY_NOT_FOUND', 'لم يتم العثور على عضو هيئة التدريس.');
      }

      if (!body.isActive) {
        if (userRow.id === actor.id) {
          throw new MasarHttpError(
            409,
            'CANNOT_DEACTIVATE_SELF',
            'لا يمكنك تعطيل حساب المنسق النشط حالياً.'
          );
        }
        const activeSupervised = db
          .select({ id: theses.id })
          .from(theses)
          .where(
            and(
              or(
                eq(theses.primarySupervisorId, request.params.id),
                eq(theses.coSupervisorId, request.params.id)
              ),
              inArray(theses.status, ['active', 'frozen'])
            )
          )
          .get();
        if (activeSupervised) {
          throw new MasarHttpError(
            409,
            'FACULTY_HAS_ACTIVE_THESES',
            'لا يمكن تعطيل عضو هيئة تدريس يشرف حالياً على رسائل نشطة أو مجمدة؛ يرجى إعادة إسناد الرسائل أولاً.'
          );
        }
      }

      const nationalCap = getNationalCap(db);
      db.transaction((tx) => {
        const { total } = countActiveSupervisionsTx(tx, request.params.id);
        tx.update(users)
          .set({
            isActive: body.isActive,
            isAvailableForNew: body.isActive && total < nationalCap,
            updatedAt: new Date(),
          })
          .where(eq(users.id, request.params.id))
          .run();
      });

      if (!body.isActive) {
        auth.revokeAllUserSessions(request.params.id);
      }

      recordAuditLog(db, {
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'COORDINATOR_FACULTY_STATUS_UPDATED',
        entityType: 'faculty',
        entityId: request.params.id,
        details: `${body.isActive ? 'تفعيل' : 'تعطيل'} حساب عضو هيئة التدريس ${userRow.fullName}.`,
      });

      return reply.status(200).send(getFacultyDTOById(db, request.params.id));
    }
  );

  // --------------------------------------------------------------------------
  // STUDENTS CRUD
  // --------------------------------------------------------------------------
  app.post('/api/coordinator/students', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(createCoordinatorStudentSchema, request.body);

    const existingEmail = db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, body.email.toLowerCase()))
      .get();
    if (existingEmail) {
      throw new MasarHttpError(
        409,
        'EMAIL_ALREADY_IN_USE',
        'البريد الإلكتروني الجامعي مستخدم بالفعل لحساب آخر.',
        { email: 'البريد الإلكتروني مستخدم بالفعل.' }
      );
    }

    const existingReg = db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.registrationNumber, body.studentNumber))
      .get();
    if (existingReg) {
      throw new MasarHttpError(
        409,
        'STUDENT_NUMBER_ALREADY_EXISTS',
        'رقم القيد الجامعي مسجل بالفعل لطالب آخر.',
        { studentNumber: 'رقم القيد مستخدم بالفعل.' }
      );
    }

    const pwHash = await Bun.password.hash(body.initialPassword);
    const id = `stu-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date();

    db.insert(users)
      .values({
        id,
        name: body.fullName,
        fullName: body.fullName,
        email: body.email.toLowerCase(),
        emailVerified: true,
        passwordHash: pwHash,
        role: 'student',
        academicDegree: 'طالب دراسات عليا',
        department: body.specialization,
        whatsapp: body.whatsapp ?? '+218920000000',
        registrationNumber: body.studentNumber,
        enrollmentSemester: body.enrollmentSemester ?? 'خريف 2026',
        gpa: body.gpa,
        isActive: true,
        documentsJson: '[]',
        createdAt: now,
        updatedAt: now,
      })
      .run();

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COORDINATOR_STUDENT_CREATED',
      entityType: 'student',
      entityId: id,
      details: `تسجيل طالب الدراسات العليا ${body.fullName} (رقم القيد: ${body.studentNumber}).`,
    });

    return reply.status(201).send(getStudentDTOById(db, id));
  });

  app.patch<{ Params: { id: string } }>('/api/coordinator/students/:id', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(updateCoordinatorStudentSchema, request.body);

    const existing = db
      .select()
      .from(users)
      .where(and(eq(users.id, request.params.id), eq(users.role, 'student')))
      .get();
    if (!existing) {
      throw new MasarHttpError(404, 'STUDENT_NOT_FOUND', 'لم يتم العثور على سجل الطالب.');
    }

    if (body.studentNumber && body.studentNumber !== existing.registrationNumber) {
      const dup = db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.registrationNumber, body.studentNumber))
        .get();
      if (dup && dup.id !== request.params.id) {
        throw new MasarHttpError(
          409,
          'STUDENT_NUMBER_ALREADY_EXISTS',
          'رقم القيد الجامعي مسجل بالفعل لطالب آخر.',
          { studentNumber: 'رقم القيد مستخدم بالفعل.' }
        );
      }
    }

    db.update(users)
      .set({
        name: body.fullName ?? existing.name,
        fullName: body.fullName ?? existing.fullName,
        registrationNumber: body.studentNumber ?? existing.registrationNumber,
        gpa: body.gpa ?? existing.gpa,
        department: body.specialization ?? existing.department,
        enrollmentSemester: body.enrollmentSemester ?? existing.enrollmentSemester,
        whatsapp: body.whatsapp ?? existing.whatsapp,
        updatedAt: new Date(),
      })
      .where(eq(users.id, request.params.id))
      .run();

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COORDINATOR_STUDENT_UPDATED',
      entityType: 'student',
      entityId: request.params.id,
      details: `تحديث بيانات الطالب ${body.fullName ?? existing.fullName}.`,
    });

    return reply.status(200).send(getStudentDTOById(db, request.params.id));
  });

  app.patch<{ Params: { id: string } }>(
    '/api/coordinator/students/:id/status',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator']);
      const body = parseBodyOrThrow(toggleActiveStatusSchema, request.body);

      const existing = db
        .select()
        .from(users)
        .where(and(eq(users.id, request.params.id), eq(users.role, 'student')))
        .get();
      if (!existing) {
        throw new MasarHttpError(404, 'STUDENT_NOT_FOUND', 'لم يتم العثور على سجل الطالب.');
      }

      db.update(users)
        .set({ isActive: body.isActive, updatedAt: new Date() })
        .where(eq(users.id, request.params.id))
        .run();

      if (!body.isActive) {
        auth.revokeAllUserSessions(request.params.id);
      }

      recordAuditLog(db, {
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'COORDINATOR_STUDENT_STATUS_UPDATED',
        entityType: 'student',
        entityId: request.params.id,
        details: `${body.isActive ? 'تفعيل' : 'تعطيل'} حساب الطالب ${existing.fullName}.`,
      });

      return reply.status(200).send(getStudentDTOById(db, request.params.id));
    }
  );

  // --------------------------------------------------------------------------
  // ROOMS CRUD (stored in system_ops with record_type = 'room')
  // --------------------------------------------------------------------------
  app.post('/api/coordinator/rooms', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(createCoordinatorRoomSchema, request.body);

    const existingCode = db
      .select({ id: systemOps.id })
      .from(systemOps)
      .where(and(eq(systemOps.recordType, 'room'), eq(systemOps.refKey, body.code)))
      .get();
    if (existingCode) {
      throw new MasarHttpError(
        409,
        'ROOM_CODE_ALREADY_EXISTS',
        'رمز القاعة مسجل بالفعل لقاعة أخرى.',
        { code: 'رمز القاعة مستخدم بالفعل.' }
      );
    }

    const id = `room-${crypto.randomUUID().slice(0, 8)}`;
    const nowIso = new Date().toISOString();

    const row = db
      .insert(systemOps)
      .values({
        id,
        recordType: 'room',
        refKey: body.code,
        actorId: actor.id,
        entityType: 'room',
        entityId: id,
        status: body.isAvailable ? 'available' : 'maintenance',
        payloadJson: JSON.stringify({
          code: body.code,
          name: body.name,
          building: body.building,
          capacity: body.capacity,
          hasProjector: body.hasProjector,
          hasVideoConf: body.hasVideoConf,
          isAvailable: body.isAvailable,
        }),
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .returning()
      .get();

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COORDINATOR_ROOM_CREATED',
      entityType: 'room',
      entityId: id,
      details: `إضافة قاعة المناقشة ${body.name} (${body.code}) بسعة ${body.capacity} مقعداً.`,
    });

    return reply.status(201).send(mapRoomOpDTO(row));
  });

  app.patch<{ Params: { id: string } }>('/api/coordinator/rooms/:id', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(updateCoordinatorRoomSchema, request.body);

    const existing = db
      .select()
      .from(systemOps)
      .where(and(eq(systemOps.recordType, 'room'), eq(systemOps.id, request.params.id)))
      .get();
    if (!existing) {
      throw new MasarHttpError(404, 'ROOM_NOT_FOUND', 'لم يتم العثور على قاعة المناقشة.');
    }

    const current = mapRoomOpDTO(existing);
    const nextCode = body.code ?? current.code ?? existing.refKey ?? existing.id;

    if (body.code && body.code !== current.code) {
      const dup = db
        .select({ id: systemOps.id })
        .from(systemOps)
        .where(and(eq(systemOps.recordType, 'room'), eq(systemOps.refKey, body.code)))
        .get();
      if (dup && dup.id !== request.params.id) {
        throw new MasarHttpError(
          409,
          'ROOM_CODE_ALREADY_EXISTS',
          'رمز القاعة مسجل بالفعل لقاعة أخرى.',
          { code: 'رمز القاعة مستخدم بالفعل.' }
        );
      }
    }

    if (body.isAvailable === false && !body.force) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const confirmedSession = db
        .select({ id: defenses.id, date: defenses.date })
        .from(defenses)
        .where(
          and(
            eq(defenses.roomId, request.params.id),
            eq(defenses.sessionStatus, 'confirmed')
          )
        )
        .all()
        .find((s) => (s.date ?? '') >= todayIso);
      if (confirmedSession) {
        throw new MasarHttpError(
          409,
          'ROOM_HAS_CONFIRMED_DEFENSES',
          'توجد جلسات مناقشة مؤكدة مجدولة في هذه القاعة؛ يرجى نقل الجلسات أو تأكيد التعطيل القسري.'
        );
      }
    }

    const nextAvailable = body.isAvailable ?? current.status === 'available';
    const nextName = body.name ?? current.name;
    const nowIso = new Date().toISOString();

    const updatedRow = db
      .update(systemOps)
      .set({
        refKey: nextCode,
        status: nextAvailable ? 'available' : 'maintenance',
        payloadJson: JSON.stringify({
          code: nextCode,
          name: nextName,
          building: body.building ?? current.building,
          capacity: body.capacity ?? current.capacity,
          hasProjector: body.hasProjector ?? current.hasProjector,
          hasVideoConf: body.hasVideoConf ?? current.hasVideoConf,
          isAvailable: nextAvailable,
        }),
        updatedAt: nowIso,
      })
      .where(eq(systemOps.id, request.params.id))
      .returning()
      .get();

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'COORDINATOR_ROOM_UPDATED',
      entityType: 'room',
      entityId: request.params.id,
      details: `تحديث بيانات قاعة المناقشة ${nextName}.`,
    });

    return reply.status(200).send(mapRoomOpDTO(updatedRow));
  });
}
