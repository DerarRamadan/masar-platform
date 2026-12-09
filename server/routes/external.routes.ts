import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { RevisionChecklistItem } from '../../src/domain/schemas';
import {
  submitBlindReviewInputSchema,
  submitExaminerForm19InputSchema,
} from '../../src/domain/validation';
import type { MasarAuth } from '../auth';
import type { MasarDb } from '../db';
import { authTokens, defenses, notifications, theses } from '../db/schema';
import { MasarHttpError, parseBodyOrThrow } from '../lib/errors';
import { assertCanEditExternalExaminer, DomainRuleError } from '../domain/stateMachine';
import { requireRole } from '../middleware/auth';
import {
  buildAnonymizedBlindReviewDTO,
  buildExaminerInviteDTO,
  listBlindReviewDTOs,
  recordAuditLog,
  safeJsonParse,
} from '../services/dto.service';

export function registerExternalRoutes(
  app: FastifyInstance,
  db: MasarDb,
  auth: MasarAuth
): void {
  // Authenticated coordinator-only overview of blind reviews
  app.get('/api/blind-reviews', async (request, reply) => {
    await requireRole(auth, db, request, ['coordinator']);
    return reply.status(200).send(listBlindReviewDTOs(db));
  });

  // Zero-login Form 23 Blind Review GET — STRICTLY strips student & supervisor identity + 410 Gone on expiry
  app.get<{ Params: { token: string } }>(
    '/api/external/blind-review/:token',
    async (request, reply) => {
      const tokenRow = db
        .select()
        .from(authTokens)
        .where(
          and(
            eq(authTokens.tokenHash, request.params.token),
            eq(authTokens.tokenType, 'blind_review')
          )
        )
        .get();

      if (!tokenRow || !tokenRow.thesisId) {
        throw new MasarHttpError(
          404,
          'BLIND_REVIEW_TOKEN_NOT_FOUND',
          'رابط التحكيم السري (نموذج 23) غير صالح أو غير موجود.'
        );
      }

      const now = Date.now();
      const expiresMs = new Date(tokenRow.expiresAt).getTime();
      if (tokenRow.status !== 'submitted' && expiresMs < now) {
        throw new MasarHttpError(
          410,
          'BLIND_REVIEW_TOKEN_EXPIRED',
          'انتهت مهلة رابط التحكيم السري (30 يوماً — نموذج 23). يرجى التواصل مع منسق الدراسات العليا لإصدار رابط جديد.'
        );
      }

      const thesisRow = db.select().from(theses).where(eq(theses.id, tokenRow.thesisId)).get();
      if (!thesisRow) {
        throw new MasarHttpError(404, 'THESIS_NOT_FOUND', 'لم يتم العثور على الرسالة المرتبطة بالرابط.');
      }

      return reply.status(200).send(buildAnonymizedBlindReviewDTO(thesisRow, tokenRow));
    }
  );

  // Zero-login Form 23 Blind Review POST
  app.post<{ Params: { token: string } }>(
    '/api/external/blind-review/:token',
    async (request, reply) => {
      const body = parseBodyOrThrow(submitBlindReviewInputSchema, request.body);

      const tokenRow = db
        .select()
        .from(authTokens)
        .where(
          and(
            eq(authTokens.tokenHash, request.params.token),
            eq(authTokens.tokenType, 'blind_review')
          )
        )
        .get();

      if (!tokenRow || !tokenRow.thesisId) {
        throw new MasarHttpError(
          404,
          'BLIND_REVIEW_TOKEN_NOT_FOUND',
          'رابط التحكيم السري (نموذج 23) غير صالح أو غير موجود.'
        );
      }

      if (tokenRow.status === 'submitted') {
        throw new DomainRuleError(
          409,
          'BLIND_REVIEW_ALREADY_SUBMITTED',
          'تم إيداع تقرير التحكيم السري (نموذج 23) مسبقاً ولا يمكن إعادة إرساله أو تعديله.'
        );
      }

      if (new Date(tokenRow.expiresAt).getTime() < Date.now()) {
        throw new MasarHttpError(
          410,
          'BLIND_REVIEW_TOKEN_EXPIRED',
          'انتهت مهلة رابط التحكيم السري (30 يوماً — نموذج 23) ولا يمكن إرسال التقرير بعد انتهاء المهلة.'
        );
      }

      const thesisRow = db.select().from(theses).where(eq(theses.id, tokenRow.thesisId)).get();
      if (!thesisRow) {
        throw new MasarHttpError(404, 'THESIS_NOT_FOUND', 'لم يتم العثور على الرسالة المرتبطة بالرابط.');
      }

      const nowIso = new Date().toISOString();
      const alias = tokenRow.anonymousAlias ?? 'محكم علمي سري';
      const updatedToken = db.transaction((tx) => {
        const tok = tx
          .update(authTokens)
          .set({
            status: 'submitted',
            payloadJson: JSON.stringify({
              recommendation: body.recommendation,
              comments: body.comments,
              reportAttachment: body.reportAttachment ?? null,
            }),
            updatedAt: nowIso,
          })
          .where(and(eq(authTokens.id, tokenRow.id), eq(authTokens.status, 'pending')))
          .returning()
          .get();

        if (!tok) {
          throw new DomainRuleError(
            409,
            'BLIND_REVIEW_ALREADY_SUBMITTED',
            'تم إيداع تقرير التحكيم السري (نموذج 23) مسبقاً ولا يمكن إعادة إرساله أو تعديله.'
          );
        }

        const existingChecklist = safeJsonParse<RevisionChecklistItem[]>(
          thesisRow.revisionChecklist,
          []
        );
        let matchedItem = false;
        const nextChecklist: RevisionChecklistItem[] = existingChecklist.map((item) => {
          const isMatch =
            item.itemKey === 'blind_review_report_received' ||
            item.label.includes('استلام تقرير المحكم السري') ||
            item.label.includes('انتظار قرار المحكم السري');
          if (!isMatch) return item;
          matchedItem = true;
          return {
            ...item,
            itemKey: 'blind_review_report_received',
            done: true,
            completedAt: nowIso,
            autoUpdated: true,
          };
        });
        if (!matchedItem) {
          nextChecklist.push({
            id: `chk-${thesisRow.id}-br`,
            itemKey: 'blind_review_report_received',
            label: 'استلام تقرير المحكم السري',
            done: true,
            completedAt: nowIso,
            autoUpdated: true,
          });
        }

        const formsCompleted = safeJsonParse<string[]>(thesisRow.formsCompleted, []);
        if (!formsCompleted.includes('form23')) {
          formsCompleted.push('form23');
        }

        tx.update(theses)
          .set({
            revisionChecklist: JSON.stringify(nextChecklist),
            formsCompleted: JSON.stringify(formsCompleted),
            updatedAt: nowIso,
          })
          .where(eq(theses.id, thesisRow.id))
          .run();

        tx.insert(notifications)
          .values({
            id: `notif-br-${crypto.randomUUID().slice(0, 8)}`,
            targetRoles: JSON.stringify(['coordinator', 'faculty']),
            title: `تم استلام تقرير التحكيم السري (${alias})`,
            message: `أودع ${alias} (${tokenRow.anonymousCode ?? tokenRow.id}) تقرير نموذج 23 للرسالة ${thesisRow.code}.`,
            type: JSON.stringify({
              category: 'blind_review',
              severity: 'info',
              href: `/supervision/theses/${thesisRow.id}`,
            }),
            isRead: false,
            createdAt: nowIso,
          })
          .run();

        return tok;
      });

      recordAuditLog(db, {
        actorId: null,
        actorName: alias,
        actorRole: 'blind_reviewer',
        action: 'BLIND_REVIEW_SUBMITTED',
        entityType: 'blind_review',
        entityId: tokenRow.id,
        details: `إيداع تقرير التحكيم السري (نموذج 23) للرمز المجهول ${tokenRow.anonymousCode ?? tokenRow.id}.`,
      });

      return reply.status(200).send(buildAnonymizedBlindReviewDTO(thesisRow, updatedToken));
    }
  );

  // Zero-login Form 19 External Examiner GET
  app.get<{ Params: { token: string } }>(
    '/api/external/examiner/:token',
    async (request, reply) => {
      const tok = db
        .select()
        .from(authTokens)
        .where(eq(authTokens.tokenHash, request.params.token))
        .get();
      if (tok && new Date(tok.expiresAt).getTime() < Date.now()) {
        throw new DomainRuleError(
          410,
          'TOKEN_EXPIRED',
          'انتهت صلاحية رابط الممتحن الخارجي (نموذج 19/22). يرجى التواصل مع منسق الدراسات العليا.'
        );
      }
      const invite = buildExaminerInviteDTO(db, request.params.token);
      if (!invite) {
        throw new MasarHttpError(
          404,
          'EXAMINER_TOKEN_NOT_FOUND',
          'رابط دعوة الممتحن الخارجي (نموذج 19/22) غير صالح أو غير موجود.'
        );
      }
      return reply.status(200).send(invite);
    }
  );

  // Zero-login Form 19 External Examiner Submit & Edit (supports both POST and PUT)
  const handleExaminerSubmitOrEdit = async (token: string, rawBody: unknown) => {
    const body = parseBodyOrThrow(submitExaminerForm19InputSchema, rawBody);
    const com = db
      .select()
      .from(defenses)
      .where(eq(defenses.externalExaminerToken, token))
      .get();

    if (!com) {
      throw new MasarHttpError(
        404,
        'EXAMINER_TOKEN_NOT_FOUND',
        'رابط دعوة الممتحن الخارجي غير صالح أو غير موجود.'
      );
    }

    const tokRow = db
      .select()
      .from(authTokens)
      .where(eq(authTokens.tokenHash, token))
      .get();
    assertCanEditExternalExaminer(db, com.thesisId, tokRow?.expiresAt);

    const nowIso = new Date().toISOString();
    const preferredDates = body.preferredDates ?? [];
    const primaryPreferredDate =
      body.preferredDate ?? preferredDates[0]?.date ?? com.externalExaminerPreferredDate;
    const isEdit = com.externalExaminerStatus !== 'pending';

    db.transaction((tx) => {
      tx.update(defenses)
        .set({
          externalExaminerStatus: body.status,
          externalExaminerPreferredDate: primaryPreferredDate,
          externalExaminerNotes: body.notes,
          updatedAt: nowIso,
        })
        .where(eq(defenses.id, com.id))
        .run();

      const tok = tx
        .select()
        .from(authTokens)
        .where(eq(authTokens.tokenHash, token))
        .get();

      const payloadJson = JSON.stringify({
        assigneeUniversity: com.externalExaminerUniversity,
        status: body.status,
        preferredDate: primaryPreferredDate,
        preferredDates,
        notes: body.notes,
      });

      if (tok) {
        tx.update(authTokens)
          .set({
            status: 'submitted',
            payloadJson,
            updatedAt: nowIso,
          })
          .where(eq(authTokens.id, tok.id))
          .run();
      } else {
        tx.insert(authTokens)
          .values({
            id: `tok-ex-${com.id}`,
            tokenHash: token,
            tokenType: 'external_examiner',
            userId: null,
            thesisId: com.thesisId,
            anonymousCode: null,
            anonymousAlias: com.externalExaminerName,
            status: 'submitted',
            payloadJson,
            expiresAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString(),
            revokedAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .run();
      }
    });

    recordAuditLog(db, {
      actorId: null,
      actorName: com.externalExaminerName,
      actorRole: 'external_examiner',
      action: isEdit ? 'EXAMINER_FORM19_UPDATED' : 'EXAMINER_FORM19_SUBMITTED',
      entityType: 'committee',
      entityId: com.id,
      details: `${isEdit ? 'تعديل' : 'تأكيد'} المواعيد المقترحة وملاحظات الممتحن الخارجي (${com.externalExaminerName}).`,
    });

    const updated = buildExaminerInviteDTO(db, token);
    if (!updated) {
      throw new MasarHttpError(500, 'INTERNAL_ERROR', 'تعذر تحديث بيانات الممتحن الخارجي.');
    }
    return updated;
  };

  app.post<{ Params: { token: string } }>(
    '/api/external/examiner/:token',
    async (request, reply) => {
      const updated = await handleExaminerSubmitOrEdit(request.params.token, request.body);
      return reply.status(200).send(updated);
    }
  );

  app.put<{ Params: { token: string } }>(
    '/api/external/examiner/:token',
    async (request, reply) => {
      const updated = await handleExaminerSubmitOrEdit(request.params.token, request.body);
      return reply.status(200).send(updated);
    }
  );
}
