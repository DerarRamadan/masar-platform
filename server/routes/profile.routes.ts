import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { PersonalDocument } from '../../src/domain/schemas';
import {
  addUserDocumentInputSchema,
  updatePreferencesInputSchema,
  updateProfileInputSchema,
} from '../../src/domain/validation';
import type { MasarAuth } from '../auth';
import type { MasarDb } from '../db';
import { users } from '../db/schema';
import { MasarHttpError, parseBodyOrThrow } from '../lib/errors';
import { assertSelfOrCoordinator, requireAuth } from '../middleware/auth';
import {
  getUserPreferencesDTO,
  getUserProfileDTO,
  listUserDocumentsDTO,
  recordAuditLog,
  safeJsonParse,
} from '../services/dto.service';
import { updateExternalQuotaAtomic } from '../services/supervision.service';

function updateUserProfileCore(
  db: MasarDb,
  targetUserId: string,
  body: ReturnType<typeof updateProfileInputSchema.parse>,
  actor: { id: string; fullName: string; role: string }
) {
  const userRow = db.select().from(users).where(eq(users.id, targetUserId)).get();
  if (!userRow) {
    throw new MasarHttpError(404, 'USER_NOT_FOUND', 'لم يتم العثور على ملف المستخدم المطلوب.');
  }

  const isAcademic = userRow.role === 'coordinator' || userRow.role === 'faculty';
  if (isAcademic && body.specializations !== undefined) {
    if (body.specializations.length < 3 || body.specializations.length > 5) {
      throw new MasarHttpError(
        400,
        'VALIDATION_ERROR',
        'يرجى إدخال من 3 إلى 5 وسوم تخصصية دقيقة لتفعيل المطابقة الذكية.',
        { specializations: 'يرجى إدخال من 3 إلى 5 وسوم تخصصية.' }
      );
    }
  }

  if (isAcademic && body.externalActiveCount !== undefined) {
    updateExternalQuotaAtomic(db, {
      facultyId: targetUserId,
      externalActiveCount: body.externalActiveCount,
      externalUniversities: body.externalUniversities ?? [],
      actor: { id: actor.id, name: actor.fullName, role: actor.role },
    });
  }

  const now = new Date();
  const nextWhatsapp = body.whatsapp ?? body.phone ?? userRow.whatsapp;
  const nextFullName = body.fullName ?? userRow.fullName;
  const nextEmail = body.email ? body.email.toLowerCase() : userRow.email;
  const nextFontScale = body.fontSizeScale ?? userRow.fontSizeScale;

  if (nextEmail !== userRow.email.toLowerCase()) {
    const emailConflict = db.select({ id: users.id }).from(users).where(eq(users.email, nextEmail)).get();
    if (emailConflict && emailConflict.id !== targetUserId) {
      throw new MasarHttpError(
        409,
        'EMAIL_ALREADY_IN_USE',
        'البريد الإلكتروني الجامعي مستخدم بالفعل لحساب آخر.',
        { email: 'البريد الإلكتروني الجامعي مستخدم بالفعل.' }
      );
    }
  }

  db.update(users)
    .set({
      name: nextFullName,
      fullName: nextFullName,
      email: nextEmail,
      whatsapp: nextWhatsapp,
      fontSizeScale: nextFontScale,
      specializationTags:
        isAcademic && body.specializations !== undefined
          ? JSON.stringify(body.specializations)
          : userRow.specializationTags,
      bio: isAcademic && body.bio !== undefined ? body.bio : userRow.bio,
      externalUniversities:
        isAcademic && body.externalUniversities !== undefined
          ? JSON.stringify(body.externalUniversities)
          : userRow.externalUniversities,
      updatedAt: now,
    })
    .where(eq(users.id, targetUserId))
    .run();

  recordAuditLog(db, {
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action: 'USER_PROFILE_UPDATED',
    entityType: 'user',
    entityId: targetUserId,
    details: `تحديث الملف الشخصي للعضو ${nextFullName} (حجم الخط: ${nextFontScale}%).`,
  });

  const updated = getUserProfileDTO(db, targetUserId);
  if (!updated) {
    throw new MasarHttpError(404, 'USER_NOT_FOUND', 'تعذر استرجاع الملف المحدث.');
  }
  return {
    ...updated,
    whatsapp: nextWhatsapp,
    fontSizeScale: nextFontScale,
  };
}

export function registerProfileRoutes(
  app: FastifyInstance,
  db: MasarDb,
  auth: MasarAuth
): void {
  app.get('/api/profile', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const profile = getUserProfileDTO(db, actor.id);
    if (!profile) {
      throw new MasarHttpError(404, 'USER_NOT_FOUND', 'لم يتم العثور على الملف الشخصي.');
    }
    const prefs = getUserPreferencesDTO(db, actor.id);
    return reply.status(200).send({
      ...profile,
      whatsapp: profile.phone,
      fontSizeScale: prefs.fontScale,
      preferences: prefs,
    });
  });

  app.patch('/api/profile', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const body = parseBodyOrThrow(updateProfileInputSchema, request.body);
    const updated = updateUserProfileCore(db, actor.id, body, actor);
    return reply.status(200).send(updated);
  });

  app.get<{ Params: { id: string } }>('/api/users/:id/profile', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    assertSelfOrCoordinator(actor, request.params.id);
    const profile = getUserProfileDTO(db, request.params.id);
    if (!profile) {
      throw new MasarHttpError(404, 'USER_NOT_FOUND', 'لم يتم العثور على ملف المستخدم.');
    }
    return reply.status(200).send(profile);
  });

  app.patch<{ Params: { id: string } }>('/api/users/:id/profile', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    assertSelfOrCoordinator(actor, request.params.id);
    const body = parseBodyOrThrow(updateProfileInputSchema, request.body);
    const updated = updateUserProfileCore(db, request.params.id, body, actor);
    return reply.status(200).send(updated);
  });

  app.get<{ Params: { id: string } }>('/api/users/:id/preferences', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    assertSelfOrCoordinator(actor, request.params.id);
    return reply.status(200).send(getUserPreferencesDTO(db, request.params.id));
  });

  app.patch<{ Params: { id: string } }>('/api/users/:id/preferences', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    assertSelfOrCoordinator(actor, request.params.id);
    const body = parseBodyOrThrow(updatePreferencesInputSchema, request.body);
    const userRow = db.select().from(users).where(eq(users.id, request.params.id)).get();
    if (!userRow) {
      throw new MasarHttpError(404, 'USER_NOT_FOUND', 'لم يتم العثور على المستخدم.');
    }

    const nextFontScale = body.fontScale ?? body.fontSizeScale ?? userRow.fontSizeScale;
    db.update(users)
      .set({
        fontSizeScale: nextFontScale,
        emailAlerts: body.emailAlerts ?? userRow.emailAlerts,
        whatsappAlerts: body.whatsappAlerts ?? userRow.whatsappAlerts,
        deadlineReminders: body.deadlineReminders ?? userRow.deadlineReminders,
        updatedAt: new Date(),
      })
      .where(eq(users.id, request.params.id))
      .run();

    return reply.status(200).send(getUserPreferencesDTO(db, request.params.id));
  });

  app.get<{ Params: { id: string } }>('/api/users/:id/documents', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    assertSelfOrCoordinator(actor, request.params.id);
    return reply.status(200).send(listUserDocumentsDTO(db, request.params.id));
  });

  app.post<{ Params: { id: string } }>('/api/users/:id/documents', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    if (request.params.id !== actor.id && actor.role !== 'coordinator') {
      throw new MasarHttpError(403, 'FORBIDDEN', 'لا تملك صلاحية رفع مستندات لمستخدم آخر.');
    }
    const body = parseBodyOrThrow(addUserDocumentInputSchema, request.body);
    const userRow = db.select().from(users).where(eq(users.id, request.params.id)).get();
    if (!userRow) {
      throw new MasarHttpError(404, 'USER_NOT_FOUND', 'لم يتم العثور على المستخدم.');
    }

    const nowIso = new Date().toISOString();
    const docId = `doc-${crypto.randomUUID().slice(0, 8)}`;
    const newDoc: PersonalDocument = {
      id: docId,
      userId: request.params.id,
      title: body.title,
      category: body.category,
      fileName: body.fileName,
      sizeLabel: body.sizeLabel,
      formCode: body.formCode,
      uploadedAt: nowIso,
    };

    const existingDocs = safeJsonParse<PersonalDocument[]>(userRow.documentsJson, []);
    existingDocs.unshift(newDoc);

    db.update(users)
      .set({ documentsJson: JSON.stringify(existingDocs), updatedAt: new Date() })
      .where(eq(users.id, request.params.id))
      .run();

    return reply.status(201).send(newDoc);
  });

  app.delete<{ Params: { id: string; docId: string } }>(
    '/api/users/:id/documents/:docId',
    async (request, reply) => {
      const actor = await requireAuth(auth, db, request);
      if (request.params.id !== actor.id && actor.role !== 'coordinator') {
        throw new MasarHttpError(403, 'FORBIDDEN', 'لا تملك صلاحية حذف مستندات مستخدم آخر.');
      }
      const userRow = db.select().from(users).where(eq(users.id, request.params.id)).get();
      if (userRow) {
        const existingDocs = safeJsonParse<PersonalDocument[]>(userRow.documentsJson, []);
        const filtered = existingDocs.filter((d) => d.id !== request.params.docId);
        db.update(users)
          .set({ documentsJson: JSON.stringify(filtered), updatedAt: new Date() })
          .where(eq(users.id, request.params.id))
          .run();
      }
      return reply.status(200).send({ success: true });
    }
  );
}
