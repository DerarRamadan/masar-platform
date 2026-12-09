import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import type { RevisionChecklistItem } from '../../src/domain/schemas';
import type { MasarDb } from '../db';
import {
  academicForms,
  authTokens,
  defenses,
  theses,
  thesisVersions,
} from '../db/schema';
import { MasarHttpError } from '../lib/errors';

export class DomainRuleError extends MasarHttpError {
  constructor(
    statusCode: 403 | 409 | 410 | 422,
    code: string,
    messageAr: string,
    fieldErrors: Record<string, string> = {}
  ) {
    super(statusCode, code, messageAr, fieldErrors);
    this.name = 'DomainRuleError';
  }
}

export type MasarTx = Parameters<Parameters<MasarDb['transaction']>[0]>[0] | MasarDb;

export type ThesisLifecycleStatus = 'active' | 'frozen' | 'completed' | 'withdrawn';

export const ALLOWED_STATUS_TRANSITIONS: Record<ThesisLifecycleStatus, ReadonlyArray<ThesisLifecycleStatus>> = {
  active: ['frozen', 'completed', 'withdrawn'],
  frozen: ['active', 'withdrawn'],
  completed: [],
  withdrawn: [],
};

export interface ThesisInvariantSnapshot {
  thesis: typeof theses.$inferSelect;
  hasPdfVersion: boolean;
  rankedSupervisorIds: string[];
  hasPassedBlindReview: boolean;
  activeCommittee: typeof defenses.$inferSelect | null;
  confirmedDefenseSession: typeof defenses.$inferSelect | null;
  allChecklistDone: boolean;
}

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function parseChecklist(raw: string | null | undefined): RevisionChecklistItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as RevisionChecklistItem[]) : [];
  } catch {
    return [];
  }
}

export function loadThesisInvariantSnapshot(
  tx: MasarTx,
  thesisId: string
): ThesisInvariantSnapshot {
  const thesis = tx.select().from(theses).where(eq(theses.id, thesisId)).get();
  if (!thesis) {
    throw new MasarHttpError(404, 'THESIS_NOT_FOUND', 'لم يتم العثور على الرسالة العلمية المطلوبة.');
  }

  const versionRow = tx
    .select({ id: thesisVersions.id })
    .from(thesisVersions)
    .where(eq(thesisVersions.thesisId, thesisId))
    .get();

  const blindRows = tx
    .select()
    .from(authTokens)
    .where(
      and(
        eq(authTokens.thesisId, thesisId),
        eq(authTokens.tokenType, 'blind_review'),
        eq(authTokens.status, 'submitted')
      )
    )
    .all();

  const hasPassedBlindReview = blindRows.some((row) => {
    if (!row.payloadJson) return false;
    try {
      const p = JSON.parse(row.payloadJson) as { recommendation?: string };
      return p.recommendation !== 'reject';
    } catch {
      return false;
    }
  });

  const activeCommittee =
    tx
      .select()
      .from(defenses)
      .where(and(eq(defenses.thesisId, thesisId), eq(defenses.committeeStatus, 'active')))
      .get() ?? null;

  const confirmedDefenseSession =
    tx
      .select()
      .from(defenses)
      .where(
        and(
          eq(defenses.thesisId, thesisId),
          eq(defenses.sessionStatus, 'confirmed'),
          isNotNull(defenses.roomId)
        )
      )
      .get() ?? null;

  const checklist = parseChecklist(thesis.revisionChecklist);
  const allChecklistDone = checklist.length > 0 && checklist.every((item) => item.done);

  return {
    thesis,
    hasPdfVersion: Boolean(versionRow),
    rankedSupervisorIds: parseJsonArray(thesis.rankedSupervisorIds),
    hasPassedBlindReview,
    activeCommittee,
    confirmedDefenseSession,
    allChecklistDone,
  };
}

export function assertNoActiveThesisForStudent(tx: MasarTx, studentId: string): void {
  const existing = tx
    .select({ id: theses.id, code: theses.code })
    .from(theses)
    .where(
      and(
        eq(theses.studentId, studentId),
        inArray(theses.status, ['active', 'frozen'])
      )
    )
    .get();
  if (existing) {
    throw new DomainRuleError(
      409,
      'ACTIVE_THESIS_ALREADY_EXISTS',
      `لدى الطالب رسالة ماجستير نشطة أو مجمدة بالفعل (${existing.code}) ولا يمكن تقديم خطة جديدة قبل إغلاقها.`
    );
  }
}

export function assertActiveStatus(snapshot: ThesisInvariantSnapshot): void {
  if (snapshot.thesis.status !== 'active') {
    throw new DomainRuleError(
      409,
      'THESIS_NOT_ACTIVE',
      snapshot.thesis.status === 'frozen'
        ? 'الرسالة مجمدة حالياً بموجب نموذج 6؛ يرجى استئناف القيد أولاً قبل تنفيذ هذا الإجراء.'
        : 'الرسالة مغلقة أو مسحوبة ولا يمكن تعديلها.'
    );
  }
}

export function assertCanRunMatching(snapshot: ThesisInvariantSnapshot): void {
  assertActiveStatus(snapshot);
  if (snapshot.thesis.stage !== 1 || snapshot.thesis.primarySupervisorId !== null) {
    throw new DomainRuleError(
      409,
      'INVALID_STAGE_TRANSITION',
      'المطابقة الذكية متاحة فقط لرسائل المرحلة الأولى غير المسندة لمشرف بعد.'
    );
  }
  if (!snapshot.hasPdfVersion) {
    throw new DomainRuleError(
      422,
      'MATCHING_MISSING_PDF',
      'لا يمكن تشغيل المطابقة الذكية قبل إرفاق ملف خطة البحث (PDF v1) في نموذج 13.'
    );
  }
  if (snapshot.rankedSupervisorIds.length === 0) {
    throw new DomainRuleError(
      422,
      'MATCHING_MISSING_PREFERENCES',
      'لا يمكن تشغيل المطابقة الذكية قبل تحديد رغبات المشرفين الثلاث في نموذج 13.'
    );
  }
}

export function assertCanAssignSupervisor(snapshot: ThesisInvariantSnapshot): void {
  assertActiveStatus(snapshot);
  if (snapshot.thesis.stage > 2) {
    throw new DomainRuleError(
      409,
      'INVALID_STAGE_TRANSITION',
      'لا يمكن تغيير المشرف الرئيسي بعد دخول الرسالة في مرحلة التحكيم السري أو المناقشة.'
    );
  }
}

export function assertCanSubmitForm10(
  snapshot: ThesisInvariantSnapshot,
  tx: MasarTx,
  semester: string
): void {
  assertActiveStatus(snapshot);
  if (snapshot.thesis.stage < 2 || !snapshot.thesis.primarySupervisorId) {
    throw new DomainRuleError(
      409,
      'INVALID_STAGE_TRANSITION',
      'التقييم الفصلي (نموذج 10) متاح فقط بعد اعتماد المشرف والانتقال للمرحلة الثانية.'
    );
  }
  const duplicate = tx
    .select({ id: academicForms.id })
    .from(academicForms)
    .where(
      and(
        eq(academicForms.thesisId, snapshot.thesis.id),
        eq(academicForms.formType, 'form10'),
        eq(academicForms.semester, semester)
      )
    )
    .get();
  if (duplicate) {
    throw new DomainRuleError(
      409,
      'FORM10_DUPLICATE_SEMESTER',
      `تم تسجيل تقييم نموذج 10 لهذه الرسالة عن فترة "${semester}" مسبقاً.`
    );
  }
}

export function assertCanToggleFreeze(snapshot: ThesisInvariantSnapshot): void {
  if (snapshot.thesis.status === 'completed' || snapshot.thesis.status === 'withdrawn') {
    throw new DomainRuleError(
      409,
      'THESIS_TERMINAL_STATE',
      'لا يمكن إيقاف أو استئناف قيد رسالة مكتملة أو مسحوبة.'
    );
  }
  if (!snapshot.thesis.isFrozen && snapshot.thesis.frozenSemesters >= 2) {
    const msg =
      'لا يمكن إيقاف القيد (نموذج 6) لفصل ثالث؛ الحد الأقصى المسموح به حسب لائحة جامعة الزاوية هو فصلان دراسيان فقط.';
    throw new DomainRuleError(409, 'FREEZE_LIMIT_REACHED', msg, { reason: msg });
  }
}

export function assertCanIssueBlindReview(snapshot: ThesisInvariantSnapshot): void {
  assertActiveStatus(snapshot);
  if (snapshot.thesis.stage < 2 || !snapshot.thesis.primarySupervisorId) {
    throw new DomainRuleError(
      409,
      'INVALID_STAGE_TRANSITION',
      'لا يمكن إحالة الرسالة للتحكيم السري (نموذج 23) قبل تسمية المشرف والانتقال للمرحلة الثانية.'
    );
  }
  if (!snapshot.hasPdfVersion) {
    throw new DomainRuleError(
      422,
      'BLIND_REVIEW_MISSING_PDF',
      'يجب إرفاق نسخة PDF صالحة من الرسالة قبل إصدار رابط التحكيم السري (نموذج 23).'
    );
  }
}

export function assertCanCreateCommittee(
  snapshot: ThesisInvariantSnapshot,
  params: { chairId: string; internalExaminerId: string }
): void {
  assertActiveStatus(snapshot);
  const supervisorId = snapshot.thesis.primarySupervisorId;
  if (!supervisorId) {
    throw new DomainRuleError(
      409,
      'INVALID_STAGE_TRANSITION',
      'لا يمكن تشكيل لجنة مناقشة (نموذج 17) لرسالة بدون مشرف علمي معتمد.'
    );
  }
  if (!snapshot.hasPassedBlindReview) {
    throw new DomainRuleError(
      409,
      'COMMITTEE_REQUIRES_BLIND_REVIEW',
      'لا يمكن تشكيل لجنة المناقشة (نموذج 17) قبل استلام نتيجة التحكيم السري (نموذج 23) بالموافقة.'
    );
  }
  if (snapshot.activeCommittee) {
    throw new DomainRuleError(
      409,
      'ACTIVE_COMMITTEE_EXISTS',
      'توجد لجنة مناقشة نشطة مسجلة لهذه الرسالة بالفعل.'
    );
  }
  if (new Set([supervisorId, params.chairId, params.internalExaminerId]).size !== 3) {
    throw new DomainRuleError(
      422,
      'COMMITTEE_COI_VIOLATION',
      'تضارب مصالح: يجب أن يكون رئيس اللجنة والمشرف العلمي والممتحن الداخلي ثلاثة أعضاء مختلفين.',
      { internalExaminerId: 'لا يجوز الجمع بين أدوار المشرف أو رئيس اللجنة أو الممتحن الداخلي.' }
    );
  }
}

export function assertCanEditExternalExaminer(
  tx: MasarTx,
  thesisId: string,
  expiresAt?: string | null
): void {
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
    throw new DomainRuleError(
      410,
      'TOKEN_EXPIRED',
      'انتهت صلاحية رابط الممتحن الخارجي (نموذج 19/22). يرجى التواصل مع منسق الدراسات العليا.'
    );
  }
  const confirmed = tx
    .select({ id: defenses.id })
    .from(defenses)
    .where(and(eq(defenses.thesisId, thesisId), eq(defenses.sessionStatus, 'confirmed')))
    .get();
  if (confirmed) {
    throw new DomainRuleError(
      409,
      'DEFENSE_ALREADY_CONFIRMED',
      'تم تثبيت موعد وقاعة جلسة المناقشة نهائياً ولا يمكن تعديل تفضيلات نموذج 19 بعد التأكيد.'
    );
  }
}

export function assertCanScheduleDefense(
  snapshot: ThesisInvariantSnapshot,
  committee: typeof defenses.$inferSelect,
  targetStatus: 'proposed' | 'confirmed' | 'completed'
): void {
  assertActiveStatus(snapshot);
  if (committee.thesisId !== snapshot.thesis.id) {
    throw new DomainRuleError(
      422,
      'COMMITTEE_THESIS_MISMATCH',
      'لجنة المناقشة المحددة لا تتبع هذه الرسالة العلمية.',
      { committeeId: 'اللجنة المختارة غير مرتبطة بالرسالة.' }
    );
  }
  if (committee.form17Status !== 'approved') {
    throw new DomainRuleError(
      409,
      'COMMITTEE_NOT_APPROVED',
      'يجب اعتماد تشكيل لجنة المناقشة (نموذج 17) قبل جدولة جلسة المناقشة.'
    );
  }
  if (!snapshot.hasPassedBlindReview) {
    throw new DomainRuleError(
      409,
      'COMMITTEE_REQUIRES_BLIND_REVIEW',
      'لا يمكن جدولة المناقشة قبل اجتياز التحكيم السري (نموذج 23).'
    );
  }
  if (targetStatus === 'confirmed' && snapshot.confirmedDefenseSession) {
    throw new DomainRuleError(
      409,
      'DEFENSE_ALREADY_CONFIRMED',
      'توجد جلسة مناقشة مؤكدة مسجلة لهذه الرسالة مسبقاً.'
    );
  }
}

export function assertCanToggleChecklist(snapshot: ThesisInvariantSnapshot): void {
  if (snapshot.thesis.status === 'completed' || snapshot.thesis.status === 'withdrawn') {
    throw new DomainRuleError(
      409,
      'THESIS_TERMINAL_STATE',
      'الرسالة في حالة نهائية مغلقة ولا يمكن تعديل قائمة الإجازة.'
    );
  }
  if (snapshot.thesis.stage < 4 || !snapshot.confirmedDefenseSession) {
    throw new DomainRuleError(
      409,
      'CHECKLIST_REQUIRES_DEFENSE',
      'تأشير بنود الإجازة والتعديلات (النماذج 21/22/25) متاح فقط بعد تثبيت جلسة المناقشة بالمرحلة الرابعة.'
    );
  }
}

export function assertCanTransitionStatus(
  snapshot: ThesisInvariantSnapshot,
  targetStatus: ThesisLifecycleStatus
): void {
  const current = snapshot.thesis.status as ThesisLifecycleStatus;
  if (!ALLOWED_STATUS_TRANSITIONS[current].includes(targetStatus)) {
    throw new DomainRuleError(
      409,
      'INVALID_STATUS_TRANSITION',
      `لا يمكن نقل حالة الرسالة من "${current}" إلى "${targetStatus}".`
    );
  }
  if (targetStatus === 'completed') {
    if (snapshot.thesis.stage !== 4 || !snapshot.confirmedDefenseSession) {
      throw new DomainRuleError(
        409,
        'COMPLETION_REQUIRES_DEFENSE',
        'لا يمكن إغلاق الرسالة كمكتملة (نموذج 25) قبل إتمام المرحلة الرابعة وتثبيت جلسة المناقشة.'
      );
    }
    if (!snapshot.allChecklistDone) {
      throw new DomainRuleError(
        409,
        'COMPLETION_CHECKLIST_INCOMPLETE',
        'لا يمكن إغلاق الرسالة وإصدار نموذج 25 قبل استيفاء جميع بنود قائمة التعديلات النهائية.'
      );
    }
  }
}
