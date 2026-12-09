import { asc, desc, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import type { RevisionChecklistItem } from '../../src/domain/schemas';
import {
  assignSupervisorInputSchema,
  bulkAssignSupervisorInputSchema,
  createThesisCommentInputSchema,
  createThesisProposalInputSchema,
  createThesisVersionInputSchema,
  submitForm10InputSchema,
  toggleForm6FreezeInputSchema,
  updateThesisStatusInputSchema,
} from '../../src/domain/validation';
import { generateSecureToken, type MasarAuth } from '../auth';
import type { MasarDb } from '../db';
import {
  academicForms,
  authTokens,
  theses,
  thesisComments,
  thesisVersions,
  users,
} from '../db/schema';
import {
  assertActiveStatus,
  assertCanIssueBlindReview,
  assertCanSubmitForm10,
  assertCanToggleChecklist,
  assertNoActiveThesisForStudent,
  loadThesisInvariantSnapshot,
} from '../domain/stateMachine';
import { MasarHttpError, parseBodyOrThrow } from '../lib/errors';
import {
  assertThesisAccess,
  getFacultyThesisRoleMap,
  requireAuth,
  requireRole,
} from '../middleware/auth';
import {
  getThesisDTOById,
  listThesisDTOs,
  recordAuditLog,
  safeJsonParse,
} from '../services/dto.service';
import {
  assignSupervisorAtomic,
  toggleForm6FreezeAtomic,
  updateThesisStatusAtomic,
} from '../services/supervision.service';

export function registerThesesRoutes(
  app: FastifyInstance,
  db: MasarDb,
  auth: MasarAuth
): void {
  app.get<{ Querystring: { stage?: string; search?: string; involvement?: 'all' | 'supervised' | 'committee' } }>(
    '/api/theses',
    async (request, reply) => {
      const actor = await requireAuth(auth, db, request);
      let list = listThesisDTOs(db);
      const { stage, search, involvement = 'all' } = request.query;

      if (actor.role === 'student') {
        list = list.filter((t) => t.studentId === actor.id);
      } else if (actor.role === 'faculty') {
        const roleMap = getFacultyThesisRoleMap(db, actor.id);
        list = list
          .filter((t) => roleMap.has(t.id))
          .map((t) => ({ ...t, facultyRole: roleMap.get(t.id) }));
        if (involvement === 'supervised') {
          list = list.filter((t) => t.facultyRole === 'supervisor');
        } else if (involvement === 'committee') {
          list = list.filter((t) => t.facultyRole === 'committee_member');
        }
      }

      if (stage && stage !== 'all') {
        list = list.filter((t) => t.stage === stage);
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(
          (t) =>
            t.code.toLowerCase().includes(q) ||
            t.title.toLowerCase().includes(q) ||
            t.abstract.toLowerCase().includes(q) ||
            t.keywords.some((k) => k.toLowerCase().includes(q))
        );
      }
      return reply.status(200).send(list);
    }
  );

  app.get<{ Params: { id: string } }>('/api/theses/:id', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    assertThesisAccess(actor, request.params.id, db, 'read');
    const thesis = getThesisDTOById(db, request.params.id);
    if (!thesis) {
      throw new MasarHttpError(404, 'THESIS_NOT_FOUND', 'لم يتم العثور على الرسالة العلمية.');
    }
    return reply.status(200).send(thesis);
  });

  app.post('/api/theses', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['student', 'coordinator']);
    const body = parseBodyOrThrow(createThesisProposalInputSchema, request.body);

    if (actor.role === 'student' && body.studentId && body.studentId !== actor.id) {
      throw new MasarHttpError(
        403,
        'FORBIDDEN_OWNER',
        'لا يمكنك تقديم مقترح رسالة باسم طالب آخر.'
      );
    }
    const targetStudentId = actor.role === 'student' ? actor.id : body.studentId;

    const stuRow = db.select({ id: users.id }).from(users).where(eq(users.id, targetStudentId)).get();
    if (!stuRow) {
      throw new MasarHttpError(404, 'STUDENT_NOT_FOUND', 'معرف الطالب غير موجود في النظام.', {
        studentId: 'معرف الطالب غير موجود.',
      });
    }

    const nowIso = new Date().toISOString();
    const id = `th-${crypto.randomUUID().slice(0, 8)}`;
    const code = `ZU-IT-2026-${Math.floor(100 + Math.random() * 899)}`;
    const rankedIds = body.rankedSupervisorIds ?? (body.preferredSupervisorId ? [body.preferredSupervisorId] : []);
    const primaryPref = body.preferredSupervisorId ?? rankedIds[0] ?? null;

    db.transaction((tx) => {
      assertNoActiveThesisForStudent(tx, targetStudentId);

      tx.insert(theses)
        .values({
          id,
          code,
          title: body.title,
          abstract: body.abstract,
          keywords: JSON.stringify(body.keywords),
          studentId: targetStudentId,
          primarySupervisorId: null,
          coSupervisorId: null,
          preferredSupervisorId: primaryPref,
          rankedSupervisorIds: JSON.stringify(rankedIds),
          stage: 1,
          stageKey: 'proposal_form3',
          status: 'active',
          startedAt: nowIso,
          expectedDays: 365,
          isFrozen: false,
          frozenAt: null,
          unfrozenAt: null,
          accumulatedFrozenDays: 0,
          frozenReason: null,
          frozenSemesters: 0,
          formsCompleted: JSON.stringify(['form3']),
          revisionChecklist: JSON.stringify([
            { id: `chk-${id}-1`, label: 'اعتماد خطة البحث من القسم (نموذج 13)', done: false },
            { id: `chk-${id}-2`, label: 'تسمية المشرف العلمي والتحقق من السقف 7/7', done: false },
          ]),
          matchRecommendationsJson: '[]',
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();
    });

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'THESIS_PROPOSAL_CREATED',
      entityType: 'thesis',
      entityId: id,
      details: `تقديم مقترح خطة بحث (نموذج 13) بعنوان "${body.title}" للرمز ${code}.`,
    });

    const created = getThesisDTOById(db, id);
    return reply.status(201).send(created);
  });

  app.patch<{ Params: { id: string } }>(
    '/api/theses/:id/supervisor',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator']);
      const body = parseBodyOrThrow(assignSupervisorInputSchema, request.body);

      assignSupervisorAtomic(db, {
        thesisId: request.params.id,
        supervisorId: body.supervisorId,
        coSupervisorId: body.coSupervisorId,
        actor: {
          id: actor.id,
          name: actor.fullName,
          role: actor.role,
        },
      });

      const updated = getThesisDTOById(db, request.params.id);
      return reply.status(200).send(updated);
    }
  );

  app.post('/api/theses/bulk-assign', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(bulkAssignSupervisorInputSchema, request.body);

    const assignedIds: string[] = [];
    const rejectedIds: string[] = [];
    let errorMessage: string | null = null;

    for (const thesisId of body.thesisIds) {
      try {
        assignSupervisorAtomic(db, {
          thesisId,
          supervisorId: body.supervisorId,
          actor: {
            id: actor.id,
            name: actor.fullName,
            role: actor.role,
          },
        });
        assignedIds.push(thesisId);
      } catch (err) {
        rejectedIds.push(thesisId);
        if (!errorMessage) {
          errorMessage =
            err instanceof Error ? err.message : 'تعذر إسناد بعض الرسائل بسبب السقف الوطني (7/7).';
        }
      }
    }

    return reply.status(200).send({
      assignedIds,
      rejectedIds,
      errorMessage,
    });
  });

  app.patch<{ Params: { id: string } }>('/api/theses/:id/status', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(updateThesisStatusInputSchema, request.body);

    updateThesisStatusAtomic(db, {
      thesisId: request.params.id,
      status: body.status,
      actor: { id: actor.id, name: actor.fullName, role: actor.role },
    });

    const updated = getThesisDTOById(db, request.params.id);
    return reply.status(200).send(updated);
  });

  app.post<{ Params: { id: string } }>('/api/theses/:id/freeze', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator']);
    const body = parseBodyOrThrow(toggleForm6FreezeInputSchema, request.body ?? {});

    const result = toggleForm6FreezeAtomic(db, {
      thesisId: request.params.id,
      reason: body.reason,
      actor: {
        id: actor.id,
        name: actor.fullName,
        role: actor.role,
      },
    });

    const updated = getThesisDTOById(db, request.params.id);
    return reply.status(200).send({
      ...updated,
      frozenSemesters: result.frozenSemesters,
    });
  });

  app.post<{ Params: { id: string } }>('/api/theses/:id/form10', async (request, reply) => {
    const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
    const { facultyId: requestedFacultyId, ...body } = parseBodyOrThrow(
      submitForm10InputSchema,
      request.body
    );

    const thesisRow = assertThesisAccess(actor, request.params.id, db, 'supervise');
    if (actor.role === 'faculty' && requestedFacultyId && requestedFacultyId !== actor.id) {
      throw new MasarHttpError(
        403,
        'FORBIDDEN_OWNER',
        'لا يمكنك تقديم تقييم نموذج 10 باسم عضو هيئة تدريس آخر.'
      );
    }

    const nowIso = new Date().toISOString();
    const id = `f10-${crypto.randomUUID().slice(0, 8)}`;
    const supervisorId =
      actor.role === 'faculty' ? actor.id : (thesisRow.primarySupervisorId ?? actor.id);

    db.transaction((tx) => {
      const snapshot = loadThesisInvariantSnapshot(tx, request.params.id);
      assertCanSubmitForm10(snapshot, tx, body.monthLabel);

      tx.insert(academicForms)
        .values({
          id,
          formType: 'form10',
          thesisId: request.params.id,
          facultyId: supervisorId,
          semester: body.monthLabel,
          decision: body.decision,
          payloadJson: JSON.stringify({
            criteriaScores: body.criteriaScores ?? {
              literatureReview: 85,
              methodology: 85,
              implementation: 85,
              writingQuality: 85,
              attendance: 90,
              scheduleAdherence: 85,
            },
          }),
          notes: body.notes,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();
    });

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'FORM10_SUBMITTED',
      entityType: 'thesis',
      entityId: request.params.id,
      details: `تسجيل تقييم متابعة (نموذج 10) للرسالة ${thesisRow.code} — ${body.monthLabel}.`,
    });

    return reply.status(201).send({
      id,
      thesisId: request.params.id,
      facultyId: supervisorId,
      monthLabel: body.monthLabel,
      decision: body.decision,
      notes: body.notes,
      submittedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });

  app.get<{ Params: { id: string } }>('/api/theses/:id/versions', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    assertThesisAccess(actor, request.params.id, db, 'read');
    const rows = db
      .select()
      .from(thesisVersions)
      .where(eq(thesisVersions.thesisId, request.params.id))
      .orderBy(asc(thesisVersions.versionNumber))
      .all();
    return reply.status(200).send(rows);
  });

  app.post<{ Params: { id: string } }>('/api/theses/:id/versions', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const body = parseBodyOrThrow(createThesisVersionInputSchema, request.body);
    const thesisRow = assertThesisAccess(actor, request.params.id, db, 'upload_version');
    const nowIso = new Date().toISOString();
    let nextVersion = 1;
    let id = '';

    db.transaction((tx) => {
      const snapshot = loadThesisInvariantSnapshot(tx, request.params.id);
      assertActiveStatus(snapshot);
      const existing = tx
        .select({ id: thesisVersions.id })
        .from(thesisVersions)
        .where(eq(thesisVersions.thesisId, request.params.id))
        .all();
      nextVersion = existing.length + 1;
      id = `ver-${request.params.id}-${nextVersion}-${crypto.randomUUID().slice(0, 4)}`;

      tx.insert(thesisVersions)
        .values({
          id,
          thesisId: request.params.id,
          versionNumber: nextVersion,
          fileName: body.fileName,
          fileSizeBytes: body.fileSizeBytes,
          fileUrl: body.fileUrl,
          storageType: body.storageType,
          uploadedAt: nowIso,
        })
        .run();
    });

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'THESIS_VERSION_UPLOADED',
      entityType: 'thesis_version',
      entityId: id,
      details: `رفع النسخة رقم ${nextVersion} (${body.fileName}) للرسالة ${thesisRow.code}.`,
    });

    return reply.status(201).send({
      id,
      thesisId: request.params.id,
      versionNumber: nextVersion,
      fileName: body.fileName,
      fileSizeBytes: body.fileSizeBytes,
      fileUrl: body.fileUrl,
      storageType: body.storageType,
      uploadedAt: nowIso,
    });
  });

  app.get<{ Params: { id: string } }>('/api/theses/:id/comments', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    assertThesisAccess(actor, request.params.id, db, 'read');
    const rows = db
      .select()
      .from(thesisComments)
      .where(eq(thesisComments.thesisId, request.params.id))
      .orderBy(desc(thesisComments.createdAt))
      .all();

    const authorIds = Array.from(new Set(rows.map((r) => r.authorId)));
    const userRows =
      authorIds.length > 0
        ? db
            .select({ id: users.id, fullName: users.fullName, role: users.role })
            .from(users)
            .where(inArray(users.id, authorIds))
            .all()
        : [];
    const userMap = new Map(userRows.map((u) => [u.id, u]));

    return reply.status(200).send(
      rows.map((c) => {
        const author = userMap.get(c.authorId);
        return {
          ...c,
          authorName: author?.fullName ?? 'عضو أكاديمي',
          authorRole: author?.role ?? 'faculty',
        };
      })
    );
  });

  app.post<{ Params: { id: string } }>('/api/theses/:id/comments', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const body = parseBodyOrThrow(createThesisCommentInputSchema, request.body);
    assertThesisAccess(actor, request.params.id, db, 'comment');

    const versionRow = db
      .select()
      .from(thesisVersions)
      .where(eq(thesisVersions.id, body.versionId))
      .get();
    if (!versionRow || versionRow.thesisId !== request.params.id) {
      throw new MasarHttpError(
        404,
        'VERSION_NOT_FOUND',
        'لم يتم العثور على نسخة الرسالة المحددة.'
      );
    }

    const id = `cmt-${crypto.randomUUID().slice(0, 8)}`;
    const nowIso = new Date().toISOString();

    db.insert(thesisComments)
      .values({
        id,
        thesisId: request.params.id,
        versionId: body.versionId,
        authorId: actor.id,
        pageRef: body.pageRef,
        body: body.body,
        status: 'open',
        createdAt: nowIso,
      })
      .run();

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'THESIS_COMMENT_ADDED',
      entityType: 'thesis_comment',
      entityId: id,
      details: `إضافة ملاحظة علمية (${body.pageRef}) على النسخة ${versionRow.versionNumber}.`,
    });

    return reply.status(201).send({
      id,
      thesisId: request.params.id,
      versionId: body.versionId,
      authorId: actor.id,
      authorName: actor.fullName,
      authorRole: actor.role,
      pageRef: body.pageRef,
      body: body.body,
      status: 'open',
      createdAt: nowIso,
    });
  });

  app.patch<{ Params: { id: string; commentId: string } }>(
    '/api/theses/:id/comments/:commentId',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
      assertThesisAccess(actor, request.params.id, db, 'supervise');
      const existing = db
        .select()
        .from(thesisComments)
        .where(eq(thesisComments.id, request.params.commentId))
        .get();
      if (!existing || existing.thesisId !== request.params.id) {
        throw new MasarHttpError(404, 'COMMENT_NOT_FOUND', 'لم يتم العثور على الملاحظة العلمية.');
      }

      const nextStatus = existing.status === 'resolved' ? 'open' : 'resolved';
      db.update(thesisComments)
        .set({ status: nextStatus })
        .where(eq(thesisComments.id, request.params.commentId))
        .run();

      const author = db
        .select({ fullName: users.fullName, role: users.role })
        .from(users)
        .where(eq(users.id, existing.authorId))
        .get();

      recordAuditLog(db, {
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'THESIS_COMMENT_STATUS_UPDATED',
        entityType: 'thesis_comment',
        entityId: existing.id,
        details: `تحديث حالة الملاحظة (${existing.pageRef}) إلى ${nextStatus === 'resolved' ? 'تمت المعالجة' : 'مفتوحة'}.`,
      });

      return reply.status(200).send({
        ...existing,
        status: nextStatus,
        authorName: author?.fullName ?? 'عضو أكاديمي',
        authorRole: author?.role ?? 'faculty',
      });
    }
  );

  app.post<{ Params: { id: string }; Body: { reviewerAlias?: string } | undefined }>(
    '/api/theses/:id/blind-reviews',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator']);
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const id = `br-${crypto.randomUUID().slice(0, 8)}`;
      // R17: 192-bit cryptographic entropy token
      const token = generateSecureToken();
      const anonymousCode = `ZU-BLIND-2026-${Math.floor(100 + Math.random() * 899)}`;
      const reviewerAlias =
        request.body && typeof request.body === 'object' && 'reviewerAlias' in request.body && typeof request.body.reviewerAlias === 'string' && request.body.reviewerAlias.trim()
          ? request.body.reviewerAlias.trim()
          : 'محكم علمي سري';

      db.transaction((tx) => {
        const snapshot = loadThesisInvariantSnapshot(tx, request.params.id);
        assertCanIssueBlindReview(snapshot);

        tx.insert(authTokens)
          .values({
            id,
            tokenHash: token,
            tokenType: 'blind_review',
            userId: null,
            thesisId: request.params.id,
            anonymousCode,
            anonymousAlias: reviewerAlias,
            status: 'pending',
            payloadJson: '{}',
            expiresAt,
            revokedAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          })
          .run();

        tx.update(theses)
          .set({ stage: 3, stageKey: 'blind_review_form23', updatedAt: nowIso })
          .where(eq(theses.id, request.params.id))
          .run();
      });

      recordAuditLog(db, {
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'BLIND_REVIEW_ISSUED',
        entityType: 'blind_review',
        entityId: id,
        details: `إصدار رابط التحكيم السري (نموذج 23) للرسالة ${request.params.id} برمز ${anonymousCode}.`,
      });

      return reply.status(201).send({
        id,
        thesisId: request.params.id,
        token,
        anonymousCode,
        reviewerAlias,
        assignedAt: nowIso,
        dueAt: expiresAt,
        status: 'pending',
      });
    }
  );

  app.patch<{ Params: { id: string; itemId: string } }>(
    '/api/theses/:id/checklist/:itemId',
    async (request, reply) => {
      const actor = await requireRole(auth, db, request, ['coordinator', 'faculty']);
      const thesisRow = assertThesisAccess(actor, request.params.id, db, 'supervise');

      db.transaction((tx) => {
        const snapshot = loadThesisInvariantSnapshot(tx, request.params.id);
        assertCanToggleChecklist(snapshot);

        const list = safeJsonParse<RevisionChecklistItem[]>(thesisRow.revisionChecklist, []);
        const updatedList = list.map((item) =>
          item.id === request.params.itemId ? { ...item, done: !item.done } : item
        );

        tx.update(theses)
          .set({
            revisionChecklist: JSON.stringify(updatedList),
            updatedAt: new Date().toISOString(),
          })
          .where(eq(theses.id, request.params.id))
          .run();
      });

      const updated = getThesisDTOById(db, request.params.id);
      return reply.status(200).send(updated);
    }
  );
}
