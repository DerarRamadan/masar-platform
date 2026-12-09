import { and, eq, inArray, sql } from 'drizzle-orm';
import type { MasarDb } from '../db';
import { systemOps, theses, users } from '../db/schema';
import { MasarHttpError } from '../lib/errors';
import {
  assertCanAssignSupervisor,
  assertCanToggleFreeze,
  assertCanTransitionStatus,
  loadThesisInvariantSnapshot,
} from '../domain/stateMachine';
import { recordAuditLog, safeJsonParse } from './dto.service';

export interface ActorInfo {
  id: string | null;
  name: string;
  role: string;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function countActiveSupervisionsTx(
  tx: Parameters<Parameters<MasarDb['transaction']>[0]>[0],
  supervisorId: string
): { zawiaCount: number; externalCount: number; total: number } {
  const localRow = tx
    .select({ cnt: sql<number>`count(*)` })
    .from(theses)
    .where(and(eq(theses.primarySupervisorId, supervisorId), inArray(theses.status, ['active', 'frozen'])))
    .get();
  const userRow = tx
    .select({ externalSupervisionsCount: users.externalSupervisionsCount })
    .from(users)
    .where(eq(users.id, supervisorId))
    .get();

  const zawiaCount = Number(localRow?.cnt ?? 0);
  const externalCount = userRow?.externalSupervisionsCount ?? 0;
  return { zawiaCount, externalCount, total: zawiaCount + externalCount };
}

function getNationalCapTx(tx: Parameters<Parameters<MasarDb['transaction']>[0]>[0], fallback = 7): number {
  const row = tx
    .select({ payloadJson: systemOps.payloadJson })
    .from(systemOps)
    .where(and(eq(systemOps.recordType, 'setting'), eq(systemOps.refKey, 'singleton')))
    .get();
  if (!row) return fallback;
  return safeJsonParse<{ nationalCap?: number }>(row.payloadJson, {}).nationalCap ?? fallback;
}

export function assignSupervisorAtomic(
  db: MasarDb,
  params: {
    thesisId: string;
    supervisorId: string;
    coSupervisorId?: string | null;
    actor: ActorInfo;
  }
): void {
  db.transaction((tx) => {
    const snapshot = loadThesisInvariantSnapshot(tx, params.thesisId);
    assertCanAssignSupervisor(snapshot);
    const thesisRow = snapshot.thesis;

    const supUser = tx.select().from(users).where(eq(users.id, params.supervisorId)).get();
    if (!supUser || (supUser.role !== 'faculty' && supUser.role !== 'coordinator')) {
      throw new MasarHttpError(
        404,
        'SUPERVISOR_NOT_FOUND',
        'لم يتم العثور على عضو هيئة التدريس المحدد.'
      );
    }

    if (thesisRow.primarySupervisorId === params.supervisorId) {
      throw new MasarHttpError(
        409,
        'DUPLICATE_SUPERVISION',
        `العضو ${supUser.fullName} مسند بالفعل كمشرف نشط على هذه الرسالة.`,
        { supervisorId: 'المشرف مسند بالفعل على هذه الرسالة.' }
      );
    }

    const nationalCap = getNationalCapTx(tx, supUser.maxCap ?? 7);
    const { zawiaCount, externalCount, total } = countActiveSupervisionsTx(tx, params.supervisorId);

    if (total >= nationalCap) {
      const msg = `تجاوز السقف الوطني للإشراف (${total}/${nationalCap}): لدى ${supUser.fullName} حالياً (${zawiaCount} جامعة الزاوية + ${externalCount} جامعات أخرى) ولا يمكن إسناد رسالة إضافية.`;
      throw new MasarHttpError(409, 'NATIONAL_SUPERVISION_CAP_REACHED', msg, {
        supervisorId: msg,
      });
    }

    const nowIso = new Date().toISOString();
    const prevSupervisorId = thesisRow.primarySupervisorId;
    const nextStage = thesisRow.stage < 2 ? 2 : thesisRow.stage;
    const nextStageKey = thesisRow.stage < 2 ? 'progress_form10' : thesisRow.stageKey;

    tx.update(theses)
      .set({
        primarySupervisorId: params.supervisorId,
        coSupervisorId:
          params.coSupervisorId !== undefined ? params.coSupervisorId : thesisRow.coSupervisorId,
        stage: nextStage,
        stageKey: nextStageKey,
        updatedAt: nowIso,
      })
      .where(eq(theses.id, params.thesisId))
      .run();

    const newTotal = total + 1;
    tx.update(users)
      .set({ isAvailableForNew: supUser.isActive && newTotal < nationalCap, updatedAt: new Date() })
      .where(eq(users.id, params.supervisorId))
      .run();

    if (prevSupervisorId && prevSupervisorId !== params.supervisorId) {
      const prevLoads = countActiveSupervisionsTx(tx, prevSupervisorId);
      tx.update(users)
        .set({ isAvailableForNew: prevLoads.total < nationalCap, updatedAt: new Date() })
        .where(eq(users.id, prevSupervisorId))
        .run();
    }

    recordAuditLog(db, {
      actorId: params.actor.id,
      actorName: params.actor.name,
      actorRole: params.actor.role,
      action: 'SUPERVISOR_ASSIGNED',
      entityType: 'thesis',
      entityId: params.thesisId,
      details: `إسناد المشرف ${supUser.fullName} للرسالة ${thesisRow.code} (النصاب الجديد: ${newTotal}/${nationalCap}).`,
      beforeJson: { primarySupervisorId: thesisRow.primarySupervisorId },
      afterJson: { primarySupervisorId: params.supervisorId, newTotal, nationalCap },
    });
  });
}

export function updateExternalQuotaAtomic(
  db: MasarDb,
  params: {
    facultyId: string;
    externalActiveCount: number;
    externalUniversities: string[];
    actor: ActorInfo;
  }
): void {
  db.transaction((tx) => {
    const supUser = tx.select().from(users).where(eq(users.id, params.facultyId)).get();
    if (!supUser || (supUser.role !== 'faculty' && supUser.role !== 'coordinator')) {
      throw new MasarHttpError(404, 'FACULTY_NOT_FOUND', 'لم يتم العثور على عضو هيئة التدريس.');
    }

    const nationalCap = getNationalCapTx(tx, supUser.maxCap ?? 7);
    const { zawiaCount } = countActiveSupervisionsTx(tx, params.facultyId);
    const projectedTotal = zawiaCount + params.externalActiveCount;

    if (projectedTotal > nationalCap) {
      const msg = `تجاوز السقف الوطني للإشراف (${projectedTotal}/${nationalCap}): (${zawiaCount} جامعة الزاوية + ${params.externalActiveCount} جامعات أخرى).`;
      throw new MasarHttpError(409, 'NATIONAL_SUPERVISION_CAP_REACHED', msg, {
        externalActiveCount: msg,
      });
    }

    tx.update(users)
      .set({
        externalSupervisionsCount: params.externalActiveCount,
        externalUniversities: JSON.stringify(params.externalUniversities),
        isAvailableForNew: supUser.isActive && projectedTotal < nationalCap,
        updatedAt: new Date(),
      })
      .where(eq(users.id, params.facultyId))
      .run();

    recordAuditLog(db, {
      actorId: params.actor.id,
      actorName: params.actor.name,
      actorRole: params.actor.role,
      action: 'EXTERNAL_QUOTA_UPDATED',
      entityType: 'faculty',
      entityId: params.facultyId,
      details: `تحديث إقرار الإشراف الخارجي للعضو ${supUser.fullName}: ${zawiaCount} جامعة الزاوية + ${params.externalActiveCount} جامعات أخرى.`,
      beforeJson: { externalSupervisionsCount: supUser.externalSupervisionsCount },
      afterJson: {
        externalSupervisionsCount: params.externalActiveCount,
        externalUniversities: params.externalUniversities,
      },
    });
  });
}

export function updateThesisStatusAtomic(
  db: MasarDb,
  params: {
    thesisId: string;
    status: 'active' | 'frozen' | 'completed' | 'withdrawn';
    actor: ActorInfo;
  }
): void {
  db.transaction((tx) => {
    const snapshot = loadThesisInvariantSnapshot(tx, params.thesisId);
    assertCanTransitionStatus(snapshot, params.status);
    const thesisRow = snapshot.thesis;

    const nowIso = new Date().toISOString();

    tx.update(theses)
      .set({
        status: params.status,
        stageKey: params.status === 'completed' ? 'completed_form25' : thesisRow.stageKey,
        stage: params.status === 'completed' ? 4 : thesisRow.stage,
        isFrozen: params.status === 'frozen' ? true : params.status === 'active' ? false : thesisRow.isFrozen,
        updatedAt: nowIso,
      })
      .where(eq(theses.id, params.thesisId))
      .run();

    // Free up supervisor slot when thesis completes or withdraws
    if ((params.status === 'completed' || params.status === 'withdrawn') && thesisRow.primarySupervisorId) {
      const nationalCap = getNationalCapTx(tx, 7);
      const { total } = countActiveSupervisionsTx(tx, thesisRow.primarySupervisorId);
      tx.update(users)
        .set({ isAvailableForNew: total < nationalCap, updatedAt: new Date() })
        .where(eq(users.id, thesisRow.primarySupervisorId))
        .run();
    }

    recordAuditLog(db, {
      actorId: params.actor.id,
      actorName: params.actor.name,
      actorRole: params.actor.role,
      action: 'THESIS_STATUS_UPDATED',
      entityType: 'thesis',
      entityId: params.thesisId,
      details: `تغيير حالة الرسالة ${thesisRow.code} من ${thesisRow.status} إلى ${params.status}.`,
      beforeJson: { status: thesisRow.status },
      afterJson: { status: params.status },
    });
  });
}

export function toggleForm6FreezeAtomic(
  db: MasarDb,
  params: {
    thesisId: string;
    reason?: string;
    actor: ActorInfo;
  }
): { isFrozen: boolean; frozenSemesters: number } {
  return db.transaction((tx) => {
    const snapshot = loadThesisInvariantSnapshot(tx, params.thesisId);
    assertCanToggleFreeze(snapshot);
    const thesisRow = snapshot.thesis;

    const now = new Date();
    const nowIso = now.toISOString();

    if (thesisRow.isFrozen) {
      const frozenMs = thesisRow.frozenAt ? new Date(thesisRow.frozenAt).getTime() : now.getTime();
      const extraDays = Math.max(0, Math.floor((now.getTime() - frozenMs) / MS_PER_DAY));
      const newAccumulated = thesisRow.accumulatedFrozenDays + extraDays;

      tx.update(theses)
        .set({
          isFrozen: false,
          status: 'active',
          unfrozenAt: nowIso,
          accumulatedFrozenDays: newAccumulated,
          updatedAt: nowIso,
        })
        .where(eq(theses.id, params.thesisId))
        .run();

      recordAuditLog(db, {
        actorId: params.actor.id,
        actorName: params.actor.name,
        actorRole: params.actor.role,
        action: 'FORM6_UNFROZEN',
        entityType: 'thesis',
        entityId: params.thesisId,
        details: `استئناف قيد الرسالة ${thesisRow.code} وإعادة تشغيل عداد المدة القانونية.`,
      });

      return { isFrozen: false, frozenSemesters: thesisRow.frozenSemesters };
    }

    if (thesisRow.frozenSemesters >= 2) {
      const msg =
        'لا يمكن إيقاف القيد (نموذج 6) لفصل ثالث؛ الحد الأقصى المسموح به حسب لائحة جامعة الزاوية هو فصلان دراسيان فقط.';
      throw new MasarHttpError(409, 'FREEZE_LIMIT_REACHED', msg, {
        reason: msg,
      });
    }

    const nextFrozenSemesters = thesisRow.frozenSemesters + 1;
    const freezeReason = params.reason?.trim() || 'إيقاف قيد مؤقت بموجب نموذج 6';

    tx.update(theses)
      .set({
        isFrozen: true,
        status: 'frozen',
        frozenAt: nowIso,
        unfrozenAt: null,
        frozenReason: freezeReason,
        frozenSemesters: nextFrozenSemesters,
        updatedAt: nowIso,
      })
      .where(eq(theses.id, params.thesisId))
      .run();

    recordAuditLog(db, {
      actorId: params.actor.id,
      actorName: params.actor.name,
      actorRole: params.actor.role,
      action: 'FORM6_FROZEN',
      entityType: 'thesis',
      entityId: params.thesisId,
      details: `تفعيل إيقاف القيد (نموذج 6 — الفصل ${nextFrozenSemesters}/2) للرسالة ${thesisRow.code}: ${freezeReason}.`,
    });

    return { isFrozen: true, frozenSemesters: nextFrozenSemesters };
  });
}
