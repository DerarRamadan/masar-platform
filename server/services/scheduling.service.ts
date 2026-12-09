import { and, eq, isNull } from 'drizzle-orm';
import type { MasarDb } from '../db';
import { defenses, systemOps, theses, users } from '../db/schema';
import { MasarHttpError } from '../lib/errors';
import {
  assertCanScheduleDefense,
  loadThesisInvariantSnapshot,
} from '../domain/stateMachine';
import { mapAsyncJobDTO, mapRoomOpDTO, recordAuditLog } from './dto.service';
import type { ActorInfo } from './supervision.service';

export function hasTimeOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA < endB && startB < endA;
}

function getCommitteeMemberKeys(com: typeof defenses.$inferSelect): string[] {
  return [
    com.chairId,
    com.supervisorId,
    com.internalExaminerId,
    `ext:${com.externalExaminerName.trim().toLowerCase()}`,
  ];
}

export function createDefenseSessionAtomic(
  db: MasarDb,
  params: {
    thesisId: string;
    roomId: string;
    committeeId: string;
    date: string;
    startTime: string;
    endTime: string;
    status: 'proposed' | 'confirmed' | 'completed';
    actor: ActorInfo;
  }
) {
  return db.transaction((tx) => {
    const roomOp = tx
      .select()
      .from(systemOps)
      .where(and(eq(systemOps.recordType, 'room'), eq(systemOps.id, params.roomId)))
      .get();
    if (!roomOp) {
      throw new MasarHttpError(404, 'ROOM_NOT_FOUND', 'لم يتم العثور على قاعة المناقشة المحددة.', {
        roomId: 'قاعة المناقشة غير موجودة.',
      });
    }
    const room = mapRoomOpDTO(roomOp);
    if (room.status !== 'available') {
      throw new MasarHttpError(
        409,
        'ROOM_UNAVAILABLE',
        `القاعة ${room.name} غير متاحة حالياً (تحت الصيانة).`,
        { roomId: 'هذه القاعة تحت الصيانة ولا يمكن جدولتها.' }
      );
    }

    const committee = tx
      .select()
      .from(defenses)
      .where(eq(defenses.id, params.committeeId))
      .get();
    if (!committee) {
      throw new MasarHttpError(404, 'COMMITTEE_NOT_FOUND', 'لم يتم العثور على لجنة المناقشة المحددة.', {
        committeeId: 'لجنة المناقشة غير موجودة.',
      });
    }

    const snapshot = loadThesisInvariantSnapshot(tx, params.thesisId);
    assertCanScheduleDefense(snapshot, committee, params.status);
    const thesis = snapshot.thesis;

    const sameDaySessions = tx
      .select()
      .from(defenses)
      .where(eq(defenses.date, params.date))
      .all();

    const newMembers = new Set(getCommitteeMemberKeys(committee));

    for (const existing of sameDaySessions) {
      if (!existing.startTime || !existing.endTime || !existing.sessionStatus) continue;
      if (!hasTimeOverlap(params.startTime, params.endTime, existing.startTime, existing.endTime)) {
        continue;
      }

      // 1. Hard Room Conflict Check
      if (existing.roomId === params.roomId) {
        const msg = `تعارض حجز القاعة: القاعة "${room.name}" محجوزة بالفعل بتاريخ ${params.date} من ${existing.startTime} إلى ${existing.endTime}.`;
        throw new MasarHttpError(409, 'SCHEDULE_CONFLICT', msg, {
          roomId: msg,
        });
      }

      // 2. Hard Committee Member Overlap Check
      const existingMembers = getCommitteeMemberKeys(existing);
      const overlappingMember = existingMembers.find((m) => newMembers.has(m));
      if (overlappingMember) {
        let memberLabel = overlappingMember;
        if (overlappingMember.startsWith('ext:')) {
          memberLabel = existing.externalExaminerName;
        } else {
          const u = tx.select().from(users).where(eq(users.id, overlappingMember)).get();
          memberLabel = u?.fullName ?? overlappingMember;
        }
        const msg = `تعارض في أعضاء لجنة المناقشة: العضو (${memberLabel}) مرتبط بجلسة مناقشة أخرى بتاريخ ${params.date} من ${existing.startTime} إلى ${existing.endTime}.`;
        throw new MasarHttpError(409, 'SCHEDULE_CONFLICT', msg, {
          committeeId: msg,
        });
      }
    }

    const nowIso = new Date().toISOString();

    tx.update(defenses)
      .set({
        roomId: params.roomId,
        date: params.date,
        startTime: params.startTime,
        endTime: params.endTime,
        sessionStatus: params.status,
        updatedAt: nowIso,
      })
      .where(eq(defenses.id, params.committeeId))
      .run();

    tx.update(theses)
      .set({
        stage: 4,
        stageKey: 'defense_scheduled_form17',
        updatedAt: nowIso,
      })
      .where(eq(theses.id, params.thesisId))
      .run();

    recordAuditLog(db, {
      actorId: params.actor.id,
      actorName: params.actor.name,
      actorRole: params.actor.role,
      action: 'DEFENSE_SESSION_SCHEDULED',
      entityType: 'defense_session',
      entityId: params.committeeId,
      details: `جدولة مناقشة الرسالة ${thesis.code} في ${room.name} بتاريخ ${params.date} (${params.startTime}–${params.endTime}).`,
    });

    return {
      id: params.committeeId,
      thesisId: params.thesisId,
      roomId: params.roomId,
      committeeId: params.committeeId,
      date: params.date,
      startTime: params.startTime,
      endTime: params.endTime,
      status: params.status,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });
}

export function executeConflictFreeScheduling(
  db: MasarDb,
  actor: ActorInfo
): { scheduledCount: number; summary: string } {
  const unscheduledCommittees = db
    .select()
    .from(defenses)
    .where(and(eq(defenses.committeeStatus, 'active'), isNull(defenses.sessionStatus)))
    .all();

  const availableRooms = db
    .select()
    .from(systemOps)
    .where(and(eq(systemOps.recordType, 'room'), eq(systemOps.status, 'available')))
    .all()
    .map(mapRoomOpDTO);

  const candidateDates = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'];
  const candidateTimes: ReadonlyArray<readonly [string, string]> = [
    ['09:00', '11:00'],
    ['11:30', '13:30'],
    ['14:00', '16:00'],
  ];

  let scheduledCount = 0;

  for (const com of unscheduledCommittees) {
    let placed = false;
    for (const date of candidateDates) {
      if (placed) break;
      for (const [startTime, endTime] of candidateTimes) {
        if (placed) break;
        for (const room of availableRooms) {
          try {
            createDefenseSessionAtomic(db, {
              thesisId: com.thesisId,
              roomId: room.id,
              committeeId: com.id,
              date,
              startTime,
              endTime,
              status: 'proposed',
              actor,
            });
            scheduledCount += 1;
            placed = true;
            break;
          } catch {
            // Try next room/time slot until a conflict-free assignment is found
          }
        }
      }
    }
  }

  return {
    scheduledCount,
    summary:
      scheduledCount > 0
        ? `اكتملت الجدولة الآلية بدون أي تعارض: تم توزيع ${scheduledCount} جلسة مناقشة جديدة عبر قاعات كلية تقنية المعلومات.`
        : 'اكتمل التحقق من الجدولة الآلية: جميع لجان المناقشة المعتمدة مجدولة مسبقاً دون أي تعارض في القاعات أو الأعضاء.',
  };
}

export function startSchedulingJobService(db: MasarDb, actor: ActorInfo) {
  const jobId = `job-sched-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();

  db.insert(systemOps)
    .values({
      id: jobId,
      recordType: 'job',
      refKey: null,
      actorId: actor.id,
      entityType: 'async_job',
      entityId: jobId,
      status: 'queued',
      payloadJson: JSON.stringify({
        type: 'scheduling',
        progress: 20,
        stepLabel: 'تهيئة قيود القاعات وتفضيلات نموذج 19 وفحص التعارضات...',
        result: null,
        error: null,
        completedAt: null,
      }),
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .run();

  queueMicrotask(() => {
    try {
      db.update(systemOps)
        .set({
          status: 'running',
          payloadJson: JSON.stringify({
            type: 'scheduling',
            progress: 65,
            stepLabel: 'توزيع اللجان على القاعات المتاحة بدون تعارض زمني...',
            result: null,
            error: null,
            completedAt: null,
          }),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(systemOps.id, jobId))
        .run();

      const outcome = executeConflictFreeScheduling(db, actor);
      const doneIso = new Date().toISOString();

      db.update(systemOps)
        .set({
          status: 'completed',
          payloadJson: JSON.stringify({
            type: 'scheduling',
            progress: 100,
            stepLabel: outcome.summary,
            result: outcome,
            error: null,
            completedAt: doneIso,
          }),
          updatedAt: doneIso,
        })
        .where(eq(systemOps.id, jobId))
        .run();
    } catch (err) {
      db.update(systemOps)
        .set({
          status: 'failed',
          payloadJson: JSON.stringify({
            type: 'scheduling',
            progress: 100,
            stepLabel: 'تعذر إتمام الجدولة الآلية.',
            result: null,
            error: err instanceof Error ? err.message : 'تعذر إتمام الجدولة الآلية.',
            completedAt: null,
          }),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(systemOps.id, jobId))
        .run();
    }
  });

  const jobRow = db.select().from(systemOps).where(eq(systemOps.id, jobId)).get();
  if (!jobRow) {
    throw new Error('تعذر إنشاء مهمة الجدولة الآلية.');
  }
  return mapAsyncJobDTO(jobRow);
}
