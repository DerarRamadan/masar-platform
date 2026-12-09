import {
  getFacultyTotalLoad,
  NATIONAL_SUPERVISION_CAP,
  stripIdentityForBlindReview,
  validateSupervisorAssignment,
  type AnonymizedBlindReviewDTO,
} from '@/domain/rules';
import {
  MasarDatabaseStateSchema,
  type AsyncJob,
  type AuditLogEntry,
  type DefenseCommittee,
  type DefenseRoom,
  type DefenseScheduleSlot,
  type DemoRole,
  type FacultyMember,
  type Form10Evaluation,
  type Form19Availability,
  type Form23BlindReview,
  type MasarDatabaseState,
  type MasarNotification,
  type MatchRecommendation,
  type PersonalDocument,
  type Student,
  type SystemSettings,
  type Thesis,
  type ThesisComment,
  type ThesisStage,
  type ThesisVersion,
  type UserPreferences,
} from '@/domain/schemas';
import { createZawiaSeedState } from '@/mocks/zawiaSeed';
import type {
  AddThesisCommentInput,
  AddThesisVersionInput,
  AddUserDocumentInput,
  AssignSupervisorInput,
  BulkAssignResult,
  BulkAssignSupervisorInput,
  ChangePasswordInput,
  CreateCoordinatorFacultyInput,
  CreateCoordinatorRoomInput,
  CreateCoordinatorStudentInput,
  CreateDefenseSessionInput,
  CreateThesisProposalInput,
  ExaminerInviteDTO,
  FacultySelfQuotaDTO,
  IMasarRepository,
  ImportCsvRecordsInput,
  ImportCsvResult,
  SaveCommitteeForm17Input,
  SubmitBlindReviewInput,
  SubmitExaminerDecisionInput,
  SubmitForm10Input,
  SubmitForm19Input,
  ToggleForm6FreezeInput,
  UpdateCoordinatorFacultyInput,
  UpdateCoordinatorRoomInput,
  UpdateCoordinatorStudentInput,
  UpdateExternalQuotaInput,
  UpdateFacultySelfProfileInput,
  UpdateSystemSettingsInput,
  UpdateUserPreferencesInput,
  UpdateUserProfileInput,
  UserProfileRecord,
} from './types';

export const MASAR_STORAGE_KEY = 'masar_zawia_demo_v1';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function nowIso(): string {
  return new Date().toISOString();
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export class MockMasarRepository implements IMasarRepository {
  private memoryState: MasarDatabaseState | null = null;
  private jobPollCounts = new Map<string, number>();

  private loadState(): MasarDatabaseState {
    const storage = getSafeStorage();
    if (storage) {
      try {
        const raw = storage.getItem(MASAR_STORAGE_KEY);
        if (raw) {
          const parsed = MasarDatabaseStateSchema.safeParse(JSON.parse(raw));
          if (parsed.success) {
            this.memoryState = parsed.data;
            return structuredClone(parsed.data);
          }
        }
      } catch {
        // Fall back to fresh seed if corrupted
      }
    }

    if (this.memoryState) {
      return structuredClone(this.memoryState);
    }

    const seeded = createZawiaSeedState();
    this.saveState(seeded);
    return structuredClone(seeded);
  }

  private saveState(state: MasarDatabaseState): void {
    const nextState: MasarDatabaseState = {
      ...state,
      updatedAt: nowIso(),
    };
    this.memoryState = structuredClone(nextState);

    const storage = getSafeStorage();
    if (storage) {
      try {
        storage.setItem(MASAR_STORAGE_KEY, JSON.stringify(nextState));
      } catch {
        // Ignore quota errors in restricted browser environments
      }
    }
  }

  private appendAuditLog(
    state: MasarDatabaseState,
    entry: {
      actorName: string;
      actorRole: DemoRole;
      action: string;
      entityType: string;
      entityId: string;
      details: string;
    },
  ): void {
    const ts = nowIso();
    const record: AuditLogEntry = {
      id: generateId('aud'),
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      details: entry.details,
      timestamp: ts,
      createdAt: ts,
      updatedAt: ts,
    };
    state.auditLogs = [record, ...state.auditLogs];
  }

  async getSnapshot(): Promise<MasarDatabaseState> {
    return this.loadState();
  }

  async resetDemoData(): Promise<MasarDatabaseState> {
    this.jobPollCounts.clear();
    const fresh = createZawiaSeedState();
    this.saveState(fresh);
    return structuredClone(fresh);
  }

  async listFaculty(): Promise<FacultyMember[]> {
    return this.loadState().faculty;
  }

  async getFacultyById(id: string): Promise<FacultyMember | null> {
    const state = this.loadState();
    return state.faculty.find((f) => f.id === id) ?? null;
  }

  async updateFacultyExternalQuota(input: UpdateExternalQuotaInput): Promise<FacultyMember> {
    const state = this.loadState();
    const index = state.faculty.findIndex((f) => f.id === input.facultyId);
    if (index === -1) {
      throw new Error('عضو هيئة التدريس غير موجود');
    }

    const existing = state.faculty[index];
    if (!existing) {
      throw new Error('عضو هيئة التدريس غير موجود');
    }

    const sanitizedExternal = Math.max(0, Math.min(NATIONAL_SUPERVISION_CAP, Math.trunc(input.externalActiveCount)));
    if (existing.localActiveCount + sanitizedExternal > NATIONAL_SUPERVISION_CAP) {
      throw new Error('تجاوز السقف الوطني للإشراف (7/7 طلاب على مستوى الجامعات الليبية)');
    }

    const total = existing.localActiveCount + sanitizedExternal;
    const updated: FacultyMember = {
      ...existing,
      externalActiveCount: sanitizedExternal,
      externalUniversities: input.externalUniversities.filter((u) => u.trim().length > 0),
      isAvailableForNew: total < NATIONAL_SUPERVISION_CAP,
      updatedAt: nowIso(),
    };

    state.faculty[index] = updated;
    this.appendAuditLog(state, {
      actorName: updated.fullName,
      actorRole: updated.isCoordinator ? 'coordinator' : 'faculty',
      action: 'UPDATE_EXTERNAL_QUOTA',
      entityType: 'faculty',
      entityId: updated.id,
      details: `تحديث العبء الخارجي إلى ${sanitizedExternal} (الإجمالي ${total}/${NATIONAL_SUPERVISION_CAP}).`,
    });

    this.saveState(state);
    return updated;
  }

  async listStudents(): Promise<Student[]> {
    return this.loadState().students;
  }

  async getStudentById(id: string): Promise<Student | null> {
    const state = this.loadState();
    return state.students.find((s) => s.id === id) ?? null;
  }

  async listTheses(filters?: { stage?: ThesisStage | 'all'; search?: string }): Promise<Thesis[]> {
    const state = this.loadState();
    let result = state.theses;

    if (filters?.stage && filters.stage !== 'all') {
      result = result.filter((t) => t.stage === filters.stage);
    }

    if (filters?.search && filters.search.trim().length > 0) {
      const q = filters.search.trim().toLowerCase();
      const studentMap = new Map(state.students.map((s) => [s.id, s]));
      const facultyMap = new Map(state.faculty.map((f) => [f.id, f]));

      result = result.filter((t) => {
        const student = studentMap.get(t.studentId);
        const supervisor = t.supervisorId ? facultyMap.get(t.supervisorId) : undefined;
        return (
          t.title.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          t.keywords.some((kw) => kw.toLowerCase().includes(q)) ||
          (student?.fullName.toLowerCase().includes(q) ?? false) ||
          (supervisor?.fullName.toLowerCase().includes(q) ?? false)
        );
      });
    }

    return result;
  }

  async getThesisById(id: string): Promise<Thesis | null> {
    const state = this.loadState();
    return state.theses.find((t) => t.id === id) ?? null;
  }

  async createThesisProposal(input: CreateThesisProposalInput): Promise<Thesis> {
    const state = this.loadState();
    const student = state.students.find((s) => s.id === input.studentId);
    if (!student) {
      throw new Error('بيانات الطالب غير موجودة');
    }

    const ts = nowIso();
    const nextNum = String(state.theses.length + 1).padStart(3, '0');
    const created: Thesis = {
      id: generateId('th'),
      code: `MS-SE-2026-${nextNum}`,
      title: input.title.trim(),
      abstract: input.abstract.trim(),
      keywords: input.keywords.map((k) => k.trim()).filter(Boolean),
      studentId: input.studentId,
      supervisorId: null,
      coSupervisorId: null,
      stage: 'proposal_form3',
      startedAt: ts,
      expectedDays: 540,
      form6Freeze: {
        isFrozen: false,
        frozenAt: null,
        unfrozenAt: null,
        accumulatedFrozenDays: 0,
        reason: null,
      },
      form10History: [],
      blindReviewId: null,
      committeeId: null,
      defenseSlotId: null,
      formsCompleted: ['form3'],
      revisionChecklist: [
        { id: generateId('chk'), label: 'اعتماد خطة البحث وتسمية المشرف الأول والثاني (نموذج 13)', done: false },
      ],
      createdAt: ts,
      updatedAt: ts,
    };

    state.theses = [created, ...state.theses];
    this.appendAuditLog(state, {
      actorName: student.fullName,
      actorRole: 'student',
      action: 'SUBMIT_FORM3_PROPOSAL',
      entityType: 'thesis',
      entityId: created.id,
      details: `تقديم مقترح رسالة جديد (${created.code}): ${created.title}`,
    });

    this.saveState(state);
    return created;
  }

  async assignSupervisor(input: AssignSupervisorInput): Promise<Thesis> {
    const state = this.loadState();
    const thesisIndex = state.theses.findIndex((t) => t.id === input.thesisId);
    if (thesisIndex === -1) {
      throw new Error('الرسالة غير موجودة');
    }
    const facultyIndex = state.faculty.findIndex((f) => f.id === input.supervisorId);
    if (facultyIndex === -1) {
      throw new Error('المشرف غير موجود');
    }

    const thesis = state.theses[thesisIndex];
    const targetFaculty = state.faculty[facultyIndex];
    if (!thesis || !targetFaculty) {
      throw new Error('تعذر تحميل بيانات التكليف');
    }

    if (thesis.supervisorId === targetFaculty.id) {
      return thesis;
    }

    const validation = validateSupervisorAssignment(targetFaculty, 1);
    if (!validation.ok) {
      throw new Error(validation.message);
    }

    const ts = nowIso();

    // Decrement previous supervisor's local load if reassigned
    if (thesis.supervisorId) {
      const prevIdx = state.faculty.findIndex((f) => f.id === thesis.supervisorId);
      const prevFac = prevIdx !== -1 ? state.faculty[prevIdx] : undefined;
      if (prevFac) {
        const nextLocal = Math.max(0, prevFac.localActiveCount - 1);
        state.faculty[prevIdx] = {
          ...prevFac,
          localActiveCount: nextLocal,
          isAvailableForNew: nextLocal + prevFac.externalActiveCount < NATIONAL_SUPERVISION_CAP,
          updatedAt: ts,
        };
      }
    }

    const nextLocalCount = targetFaculty.localActiveCount + 1;
    state.faculty[facultyIndex] = {
      ...targetFaculty,
      localActiveCount: nextLocalCount,
      isAvailableForNew: nextLocalCount + targetFaculty.externalActiveCount < NATIONAL_SUPERVISION_CAP,
      updatedAt: ts,
    };

    const nextStage: ThesisStage =
      thesis.stage === 'proposal_form3' ? 'supervisor_assignment_form13' : thesis.stage;
    const formsCompleted = thesis.formsCompleted.includes('form13')
      ? thesis.formsCompleted
      : [...thesis.formsCompleted, 'form13'];

    const updatedThesis: Thesis = {
      ...thesis,
      supervisorId: targetFaculty.id,
      stage: nextStage,
      formsCompleted,
      updatedAt: ts,
    };
    state.theses[thesisIndex] = updatedThesis;

    this.appendAuditLog(state, {
      actorName: input.actorName ?? 'د. زايد العربي خليفة',
      actorRole: input.actorRole ?? 'coordinator',
      action: 'ASSIGN_SUPERVISOR_FORM13',
      entityType: 'thesis',
      entityId: updatedThesis.id,
      details: `تكليف ${targetFaculty.fullName} بالإشراف على ${updatedThesis.code} (العبء الجديد ${getFacultyTotalLoad(state.faculty[facultyIndex]!)}/${NATIONAL_SUPERVISION_CAP}).`,
    });

    this.saveState(state);
    return updatedThesis;
  }

  async bulkAssignSupervisor(input: BulkAssignSupervisorInput): Promise<BulkAssignResult> {
    const assignedIds: string[] = [];
    const rejectedIds: string[] = [];
    let errorMessage: string | null = null;

    for (const thesisId of input.thesisIds) {
      try {
        await this.assignSupervisor({
          thesisId,
          supervisorId: input.supervisorId,
          actorName: input.actorName,
          actorRole: input.actorRole,
        });
        assignedIds.push(thesisId);
      } catch (err) {
        rejectedIds.push(thesisId);
        errorMessage = err instanceof Error ? err.message : 'تعذر إتمام التكليف الجماعي';
      }
    }

    return { assignedIds, rejectedIds, errorMessage };
  }

  async toggleForm6Freeze(input: ToggleForm6FreezeInput): Promise<Thesis> {
    const state = this.loadState();
    const index = state.theses.findIndex((t) => t.id === input.thesisId);
    if (index === -1) {
      throw new Error('الرسالة غير موجودة');
    }

    const thesis = state.theses[index];
    if (!thesis) {
      throw new Error('الرسالة غير موجودة');
    }

    const ts = nowIso();
    const currentlyFrozen = thesis.form6Freeze.isFrozen;
    let nextFreeze = thesis.form6Freeze;

    if (!currentlyFrozen) {
      nextFreeze = {
        isFrozen: true,
        frozenAt: ts,
        unfrozenAt: null,
        accumulatedFrozenDays: thesis.form6Freeze.accumulatedFrozenDays,
        reason: input.reason?.trim() || 'إيقاف قيد مؤقت معتمد وفق نموذج 6',
      };
    } else {
      const frozenStartMs = thesis.form6Freeze.frozenAt
        ? new Date(thesis.form6Freeze.frozenAt).getTime()
        : Date.now();
      const deltaDays = Math.max(0, Math.floor((Date.now() - frozenStartMs) / MS_PER_DAY));
      nextFreeze = {
        isFrozen: false,
        frozenAt: null,
        unfrozenAt: ts,
        accumulatedFrozenDays: thesis.form6Freeze.accumulatedFrozenDays + deltaDays,
        reason: thesis.form6Freeze.reason,
      };
    }

    const formsCompleted = thesis.formsCompleted.includes('form6')
      ? thesis.formsCompleted
      : [...thesis.formsCompleted, 'form6'];

    const updated: Thesis = {
      ...thesis,
      form6Freeze: nextFreeze,
      formsCompleted,
      updatedAt: ts,
    };

    state.theses[index] = updated;
    this.appendAuditLog(state, {
      actorName: input.actorName ?? 'د. زايد العربي خليفة',
      actorRole: input.actorRole ?? 'coordinator',
      action: currentlyFrozen ? 'DISABLE_FORM6_FREEZE' : 'ENABLE_FORM6_FREEZE',
      entityType: 'thesis',
      entityId: updated.id,
      details: currentlyFrozen
        ? `استئناف القيد وإعادة تشغيل عداد المدة للرسالة ${updated.code}.`
        : `تفعيل تجميد القيد (نموذج 6) وإيقاف عداد التأخير للرسالة ${updated.code}.`,
    });

    this.saveState(state);
    return updated;
  }

  async submitForm10Evaluation(input: SubmitForm10Input): Promise<Form10Evaluation> {
    const state = this.loadState();
    const thesisIndex = state.theses.findIndex((t) => t.id === input.thesisId);
    if (thesisIndex === -1) {
      throw new Error('الرسالة غير موجودة');
    }

    const thesis = state.theses[thesisIndex];
    if (!thesis) {
      throw new Error('الرسالة غير موجودة');
    }

    const faculty = state.faculty.find((f) => f.id === input.facultyId);
    const ts = nowIso();
    const evaluation: Form10Evaluation = {
      id: generateId('f10'),
      thesisId: input.thesisId,
      facultyId: input.facultyId,
      monthLabel: input.monthLabel,
      decision: input.decision,
      notes: input.notes.trim(),
      submittedAt: ts,
      createdAt: ts,
      updatedAt: ts,
    };

    const formsCompleted = thesis.formsCompleted.includes('form10')
      ? thesis.formsCompleted
      : [...thesis.formsCompleted, 'form10'];

    state.theses[thesisIndex] = {
      ...thesis,
      stage: thesis.stage === 'supervisor_assignment_form13' ? 'progress_form10' : thesis.stage,
      form10History: [evaluation, ...thesis.form10History],
      formsCompleted,
      updatedAt: ts,
    };

    this.appendAuditLog(state, {
      actorName: faculty?.fullName ?? 'عضو هيئة التدريس',
      actorRole: 'faculty',
      action: 'SUBMIT_FORM10_EVALUATION',
      entityType: 'thesis',
      entityId: thesis.id,
      details: `تقييم المتابعة الدورية (نموذج 10) للفترة ${input.monthLabel} للرسالة ${thesis.code}.`,
    });

    this.saveState(state);
    return evaluation;
  }

  async toggleRevisionChecklistItem(thesisId: string, itemId: string): Promise<Thesis> {
    const state = this.loadState();
    const index = state.theses.findIndex((t) => t.id === thesisId);
    if (index === -1) {
      throw new Error('الرسالة غير موجودة');
    }

    const thesis = state.theses[index];
    if (!thesis) {
      throw new Error('الرسالة غير موجودة');
    }

    const updated: Thesis = {
      ...thesis,
      revisionChecklist: thesis.revisionChecklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item,
      ),
      updatedAt: nowIso(),
    };

    state.theses[index] = updated;
    this.saveState(state);
    return updated;
  }

  async listBlindReviews(): Promise<Form23BlindReview[]> {
    return this.loadState().blindReviews;
  }

  async getBlindReviewByToken(token: string): Promise<AnonymizedBlindReviewDTO | null> {
    const state = this.loadState();
    const review = state.blindReviews.find((r) => r.token === token);
    if (!review) {
      return null;
    }
    const thesis = state.theses.find((t) => t.id === review.thesisId);
    if (!thesis) {
      return null;
    }
    return stripIdentityForBlindReview(thesis, review);
  }

  async submitBlindReviewByToken(input: SubmitBlindReviewInput): Promise<AnonymizedBlindReviewDTO> {
    const state = this.loadState();
    const index = state.blindReviews.findIndex((r) => r.token === input.token);
    if (index === -1) {
      throw new Error('رمز التحكيم السري غير صالح أو منتهي الصلاحية');
    }

    const existing = state.blindReviews[index];
    if (!existing) {
      throw new Error('رمز التحكيم السري غير صالح');
    }

    const thesis = state.theses.find((t) => t.id === existing.thesisId);
    if (!thesis) {
      throw new Error('الرسالة المرتبطة غير موجودة');
    }

    const ts = nowIso();
    const updatedReview: Form23BlindReview = {
      ...existing,
      status: 'submitted',
      recommendation: input.recommendation,
      comments: input.comments.trim(),
      submittedAt: ts,
      updatedAt: ts,
    };

    state.blindReviews[index] = updatedReview;

    const thesisIdx = state.theses.findIndex((t) => t.id === thesis.id);
    if (thesisIdx !== -1 && state.theses[thesisIdx]) {
      const currentThesis = state.theses[thesisIdx];
      state.theses[thesisIdx] = {
        ...currentThesis,
        formsCompleted: currentThesis.formsCompleted.includes('form23')
          ? currentThesis.formsCompleted
          : [...currentThesis.formsCompleted, 'form23'],
        updatedAt: ts,
      };
    }

    this.appendAuditLog(state, {
      actorName: updatedReview.reviewerAlias,
      actorRole: 'blind_reviewer',
      action: 'SUBMIT_FORM23_BLIND_REVIEW',
      entityType: 'blind_review',
      entityId: updatedReview.id,
      details: `إيداع قرار التحكيم السري للرمز المجهول ${updatedReview.anonymousCode}.`,
    });

    this.saveState(state);
    return stripIdentityForBlindReview(thesis, updatedReview);
  }

  async listCommittees(): Promise<DefenseCommittee[]> {
    return this.loadState().committees;
  }

  async saveCommitteeForm17(input: SaveCommitteeForm17Input): Promise<DefenseCommittee> {
    const state = this.loadState();
    const ts = nowIso();

    if (input.chairId === input.internalExaminerId || input.supervisorId === input.internalExaminerId) {
      throw new Error('لا يمكن تكرار نفس العضو في أكثر من دور داخل لجنة المناقشة');
    }

    const existingIndex = input.id
      ? state.committees.findIndex((c) => c.id === input.id)
      : state.committees.findIndex((c) => c.thesisId === input.thesisId);

    let saved: DefenseCommittee;
    if (existingIndex !== -1 && state.committees[existingIndex]) {
      const prev = state.committees[existingIndex];
      saved = {
        ...prev,
        chairId: input.chairId,
        supervisorId: input.supervisorId,
        internalExaminerId: input.internalExaminerId,
        externalExaminerName: input.externalExaminerName.trim(),
        externalExaminerUniversity: input.externalExaminerUniversity.trim(),
        form17Status: input.form17Status,
        approvedAt: input.form17Status === 'approved' ? prev.approvedAt ?? ts : null,
        updatedAt: ts,
      };
      state.committees[existingIndex] = saved;
    } else {
      const tokenSeq = String(state.committees.length + 1).padStart(2, '0');
      saved = {
        id: generateId('com'),
        thesisId: input.thesisId,
        chairId: input.chairId,
        supervisorId: input.supervisorId,
        internalExaminerId: input.internalExaminerId,
        externalExaminerName: input.externalExaminerName.trim(),
        externalExaminerUniversity: input.externalExaminerUniversity.trim(),
        externalExaminerToken: `exam-tok-2026-${tokenSeq}`,
        externalExaminerStatus: 'pending',
        externalExaminerPreferredDate: null,
        externalExaminerNotes: null,
        form17Status: input.form17Status,
        approvedAt: input.form17Status === 'approved' ? ts : null,
        createdAt: ts,
        updatedAt: ts,
      };
      state.committees = [saved, ...state.committees];
    }

    const thesisIdx = state.theses.findIndex((t) => t.id === input.thesisId);
    if (thesisIdx !== -1 && state.theses[thesisIdx]) {
      const th = state.theses[thesisIdx];
      state.theses[thesisIdx] = {
        ...th,
        committeeId: saved.id,
        stage: input.form17Status === 'approved' ? 'defense_scheduled_form17' : th.stage,
        formsCompleted: th.formsCompleted.includes('form17')
          ? th.formsCompleted
          : [...th.formsCompleted, 'form17'],
        updatedAt: ts,
      };
    }

    this.appendAuditLog(state, {
      actorName: 'د. زايد العربي خليفة',
      actorRole: 'coordinator',
      action: input.form17Status === 'approved' ? 'APPROVE_FORM17_COMMITTEE' : 'SAVE_FORM17_DRAFT',
      entityType: 'committee',
      entityId: saved.id,
      details: `${input.form17Status === 'approved' ? 'اعتماد' : 'حفظ مسودة'} لجنة المناقشة (نموذج 17) مع الممتحن الخارجي ${saved.externalExaminerName}.`,
    });

    this.saveState(state);
    return saved;
  }

  private buildExaminerInviteDTO(state: MasarDatabaseState, committee: DefenseCommittee): ExaminerInviteDTO | null {
    const thesis = state.theses.find((t) => t.id === committee.thesisId);
    if (!thesis) {
      return null;
    }
    const student = state.students.find((s) => s.id === thesis.studentId);
    const supervisor = state.faculty.find((f) => f.id === committee.supervisorId);
    const chair = state.faculty.find((f) => f.id === committee.chairId);
    const internalExaminer = state.faculty.find((f) => f.id === committee.internalExaminerId);
    const scheduledSlot = state.scheduleSlots.find((s) => s.committeeId === committee.id) ?? null;
    const room = scheduledSlot
      ? state.rooms.find((r) => r.id === scheduledSlot.roomId) ?? null
      : null;

    return {
      committee,
      thesisTitle: thesis.title,
      thesisCode: thesis.code,
      studentName: student?.fullName ?? 'طالب دراسات عليا',
      supervisorName: supervisor?.fullName ?? 'غير محدد',
      chairName: chair?.fullName ?? 'غير محدد',
      internalExaminerName: internalExaminer?.fullName ?? 'غير محدد',
      scheduledSlot,
      room,
    };
  }

  async getExaminerInviteByToken(token: string): Promise<ExaminerInviteDTO | null> {
    const state = this.loadState();
    const committee = state.committees.find((c) => c.externalExaminerToken === token);
    if (!committee) {
      return null;
    }
    return this.buildExaminerInviteDTO(state, committee);
  }

  async submitExaminerDecisionByToken(input: SubmitExaminerDecisionInput): Promise<ExaminerInviteDTO> {
    const state = this.loadState();
    const idx = state.committees.findIndex((c) => c.externalExaminerToken === input.token);
    if (idx === -1 || !state.committees[idx]) {
      throw new Error('رابط دعوة الممتحن الخارجي غير صالح');
    }

    const existing = state.committees[idx];
    const ts = nowIso();
    const updated: DefenseCommittee = {
      ...existing,
      externalExaminerStatus: input.status,
      externalExaminerPreferredDate: input.preferredDate ?? existing.externalExaminerPreferredDate,
      externalExaminerNotes: input.notes.trim(),
      updatedAt: ts,
    };
    state.committees[idx] = updated;

    this.appendAuditLog(state, {
      actorName: updated.externalExaminerName,
      actorRole: 'external_examiner',
      action: 'SUBMIT_EXTERNAL_EXAMINER_RESPONSE',
      entityType: 'committee',
      entityId: updated.id,
      details: `استلام رد الممتحن الخارجي (${updated.externalExaminerUniversity}) للجنة ${updated.id}.`,
    });

    this.saveState(state);
    const dto = this.buildExaminerInviteDTO(state, updated);
    if (!dto) {
      throw new Error('تعذر تحميل بيانات الدعوة');
    }
    return dto;
  }

  async listForm19Availability(): Promise<Form19Availability[]> {
    return this.loadState().form19Availability;
  }

  async submitForm19Availability(input: SubmitForm19Input): Promise<Form19Availability> {
    const state = this.loadState();
    const ts = nowIso();
    const faculty = state.faculty.find((f) => f.id === input.facultyId);
    const existingIdx = state.form19Availability.findIndex(
      (f) => f.facultyId === input.facultyId && f.thesisId === input.thesisId,
    );

    const record: Form19Availability = {
      id: existingIdx !== -1 && state.form19Availability[existingIdx]
        ? state.form19Availability[existingIdx].id
        : generateId('f19'),
      facultyId: input.facultyId,
      thesisId: input.thesisId,
      preferredDates: input.preferredDates.slice(0, 3),
      submittedAt: ts,
      createdAt:
        existingIdx !== -1 && state.form19Availability[existingIdx]
          ? state.form19Availability[existingIdx].createdAt
          : ts,
      updatedAt: ts,
    };

    if (existingIdx !== -1) {
      state.form19Availability[existingIdx] = record;
    } else {
      state.form19Availability = [record, ...state.form19Availability];
    }

    this.appendAuditLog(state, {
      actorName: faculty?.fullName ?? 'عضو هيئة التدريس',
      actorRole: 'faculty',
      action: 'SUBMIT_FORM19_AVAILABILITY',
      entityType: 'form19',
      entityId: record.id,
      details: `إرسال ${record.preferredDates.length} مواعيد مقترحة للمناقشة (نموذج 19).`,
    });

    this.saveState(state);
    return record;
  }

  async listRooms(): Promise<DefenseRoom[]> {
    return this.loadState().rooms;
  }

  async importCsvRecords(input: ImportCsvRecordsInput): Promise<ImportCsvResult> {
    const state = this.loadState();
    const ts = nowIso();
    let importedCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];

    if (input.target === 'rooms') {
      for (const [idx, row] of input.rows.entries()) {
        const name = row['name']?.trim();
        const building = row['building']?.trim() || 'كلية تقنية المعلومات';
        const capacity = Number(row['capacity'] ?? 25);
        if (!name || Number.isNaN(capacity) || capacity <= 0) {
          skippedCount += 1;
          errors.push(`السطر ${idx + 1}: اسم القاعة أو السعة غير صالحة`);
          continue;
        }
        state.rooms.push({
          id: generateId('room'),
          name,
          building,
          capacity,
          hasProjector: row['hasProjector'] !== 'false',
          hasVideoConf: row['hasVideoConf'] === 'true',
          status: 'available',
          createdAt: ts,
          updatedAt: ts,
        });
        importedCount += 1;
      }
    } else if (input.target === 'faculty') {
      for (const [idx, row] of input.rows.entries()) {
        const fullName = row['fullName']?.trim();
        const email = row['email']?.trim();
        if (!fullName || !email || !email.includes('@')) {
          skippedCount += 1;
          errors.push(`السطر ${idx + 1}: الاسم أو البريد الجامعي غير صالح`);
          continue;
        }
        state.faculty.push({
          id: generateId('fac'),
          fullName,
          rank: 'أستاذ مساعد',
          department: row['department']?.trim() || 'قسم هندسة البرمجيات',
          email,
          phone: row['phone']?.trim() || '+218910000000',
          specializations: (row['specializations'] ?? 'هندسة البرمجيات')
            .split(/[،,]/)
            .map((s) => s.trim())
            .filter(Boolean),
          localActiveCount: 0,
          externalActiveCount: 0,
          externalUniversities: [],
          isCoordinator: false,
          isAvailableForNew: true,
          createdAt: ts,
          updatedAt: ts,
        });
        importedCount += 1;
      }
    } else {
      for (const [idx, row] of input.rows.entries()) {
        const fullName = row['fullName']?.trim();
        const registrationNumber = row['registrationNumber']?.trim();
        const email = row['email']?.trim();
        if (!fullName || !registrationNumber || !email || !email.includes('@')) {
          skippedCount += 1;
          errors.push(`السطر ${idx + 1}: بيانات الطالب ناقصة`);
          continue;
        }
        state.students.push({
          id: generateId('stu'),
          registrationNumber,
          fullName,
          email,
          phone: row['phone']?.trim() || '+218920000000',
          track: row['track']?.trim() || 'هندسة البرمجيات',
          enrollmentSemester: row['enrollmentSemester']?.trim() || 'خريف 2026',
          gpa: Number(row['gpa'] ?? 3.5),
          createdAt: ts,
          updatedAt: ts,
        });
        importedCount += 1;
      }
    }

    this.appendAuditLog(state, {
      actorName: 'د. زايد العربي خليفة',
      actorRole: 'coordinator',
      action: 'IMPORT_CSV_RECORDS',
      entityType: input.target,
      entityId: generateId('csv'),
      details: `استيراد ${importedCount} سجل بنجاح (${skippedCount} متخطى) في جدول ${input.target}.`,
    });

    this.saveState(state);
    return { importedCount, skippedCount, errors };
  }

  async listScheduleSlots(): Promise<DefenseScheduleSlot[]> {
    return this.loadState().scheduleSlots;
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    return this.loadState().auditLogs;
  }

  async startOrToolsScheduleJob(): Promise<AsyncJob> {
    const state = this.loadState();
    const ts = nowIso();
    const jobId = generateId('job-ortools');
    const job: AsyncJob = {
      id: jobId,
      jobId,
      type: 'ortools_schedule',
      status: 'queued',
      progress: 12,
      stepLabel: 'في الانتظار — تجهيز قيود القاعات ولجان نموذج 17 وتفضيلات نموذج 19',
      createdAt: ts,
      updatedAt: ts,
      completedAt: null,
      resultSummary: null,
    };

    state.asyncJobs = [job, ...state.asyncJobs];
    this.jobPollCounts.set(jobId, 0);
    this.saveState(state);
    return job;
  }

  async startSmartMatchingJob(thesisId?: string): Promise<AsyncJob> {
    const state = this.loadState();
    const ts = nowIso();
    const jobId = generateId('job-match');
    const job: AsyncJob = {
      id: jobId,
      jobId,
      type: 'smart_matching',
      status: 'queued',
      progress: 15,
      stepLabel: thesisId
        ? `في الانتظار — حساب متجهات TF-IDF والتضمين الدلالي للرسالة ${thesisId}`
        : 'في الانتظار — تشغيل محرك التطابق الدلالي وخوارزمية Hungarian للرسائل غير المسندة',
      createdAt: ts,
      updatedAt: ts,
      completedAt: null,
      resultSummary: null,
    };

    state.asyncJobs = [job, ...state.asyncJobs];
    this.jobPollCounts.set(jobId, 0);
    this.saveState(state);
    return job;
  }

  async getJobStatus(jobId: string): Promise<AsyncJob | null> {
    const state = this.loadState();
    const idx = state.asyncJobs.findIndex((j) => j.jobId === jobId);
    if (idx === -1 || !state.asyncJobs[idx]) {
      return null;
    }

    const job = state.asyncJobs[idx];
    if (job.status === 'completed' || job.status === 'failed') {
      return job;
    }

    const pollCount = (this.jobPollCounts.get(jobId) ?? 0) + 1;
    this.jobPollCounts.set(jobId, pollCount);
    const ts = nowIso();

    if (pollCount === 1) {
      const runningJob: AsyncJob = {
        ...job,
        status: 'running',
        progress: 58,
        stepLabel:
          job.type === 'ortools_schedule'
            ? 'قيد التشغيل — حل قيود التعارض عبر OR-Tools CP-SAT على 15 قاعة'
            : 'قيد التشغيل — موازنة السقف الوطني 7/7 وحساب درجات التطابق الدلالي',
        updatedAt: ts,
      };
      state.asyncJobs[idx] = runningJob;
      this.saveState(state);
      return runningJob;
    }

    // Complete job on 2nd poll and materialize deterministic outputs
    let resultSummary: string;
    if (job.type === 'ortools_schedule') {
      const unscheduledCommittees = state.committees.filter(
        (c) =>
          c.form17Status === 'approved' &&
          !state.scheduleSlots.some((slot) => slot.committeeId === c.id),
      );
      const availableRooms = state.rooms.filter((r) => r.status === 'available');

      let createdSlots = 0;
      for (const [offset, com] of unscheduledCommittees.entries()) {
        const room = availableRooms[offset % Math.max(1, availableRooms.length)];
        if (!room) {
          continue;
        }
        const newSlot: DefenseScheduleSlot = {
          id: generateId('slot'),
          thesisId: com.thesisId,
          committeeId: com.id,
          roomId: room.id,
          date: `2026-12-${String(20 + offset).padStart(2, '0')}`,
          startTime: '10:00',
          endTime: '12:00',
          status: 'proposed',
          createdAt: ts,
          updatedAt: ts,
        };
        state.scheduleSlots.push(newSlot);
        createdSlots += 1;
      }

      resultSummary = `تم توليد جدول خالٍ من التعارض بنجاح (${state.scheduleSlots.length} مواعيد مناقشة موزعة، منها ${createdSlots} موعد جديد).`;
    } else {
      const eligibleFaculty = state.faculty.filter(
        (f) => getFacultyTotalLoad(f) < NATIONAL_SUPERVISION_CAP,
      );
      const unassignedTheses = state.theses.filter((t) => t.supervisorId === null);
      for (const thesis of unassignedTheses) {
        const alreadyHas = state.matchRecommendations.some((m) => m.thesisId === thesis.id);
        if (alreadyHas) {
          continue;
        }
        const topCandidate = eligibleFaculty[0];
        if (topCandidate) {
          state.matchRecommendations.push({
            id: generateId('mr'),
            thesisId: thesis.id,
            facultyId: topCandidate.id,
            tfidfScore: 0.87,
            embeddingScore: 0.91,
            combinedScore: 0.89,
            algorithmRank: 1,
            matchedKeywords: thesis.keywords.slice(0, 2),
            explanation: `ترشيح آلي وفق تقارب الكلمات المفتاحية وتوفر سعة إشراف (${getFacultyTotalLoad(topCandidate)}/${NATIONAL_SUPERVISION_CAP}).`,
            createdAt: ts,
            updatedAt: ts,
          });
        }
      }
      resultSummary = `اكتمل التطابق الذكي لـ ${unassignedTheses.length} رسائل غير مسندة مع استبعاد الأساتذة المكتمل نصابهم (7/7).`;
    }

    const completedJob: AsyncJob = {
      ...job,
      status: 'completed',
      progress: 100,
      stepLabel: 'مكتمل — النتائج جاهزة للمراجعة والاعتماد',
      completedAt: ts,
      updatedAt: ts,
      resultSummary,
    };

    state.asyncJobs[idx] = completedJob;
    this.appendAuditLog(state, {
      actorName: 'محرك مسار الذكي',
      actorRole: 'coordinator',
      action: job.type === 'ortools_schedule' ? 'ORTOOLS_SCHEDULE_COMPLETED' : 'SMART_MATCHING_COMPLETED',
      entityType: 'async_job',
      entityId: job.jobId,
      details: resultSummary,
    });

    this.saveState(state);
    return completedJob;
  }

  async getMatchRecommendations(thesisId?: string): Promise<MatchRecommendation[]> {
    const state = this.loadState();
    if (!thesisId) {
      return state.matchRecommendations;
    }
    return state.matchRecommendations
      .filter((m) => m.thesisId === thesisId)
      .sort((a, b) => a.algorithmRank - b.algorithmRank);
  }

  async updateFacultySelfProfile(input: UpdateFacultySelfProfileInput): Promise<FacultyMember> {
    const db = this.loadState();
    const member = db.faculty.find((f) => f.id === input.facultyId);
    if (!member) {
      throw new Error('لم يتم العثور على ملف عضو هيئة التدريس.');
    }
    const cap = db.settings.nationalSupervisionCap;
    if (member.localActiveCount + input.externalActiveCount > cap) {
      throw new Error(`تجاوز السقف الوطني للإشراف (${cap}/${cap} طلاب على مستوى الجامعات الليبية)`);
    }
    const updated: FacultyMember = {
      ...member,
      specializations: input.specializations,
      phone: input.phone,
      bio: input.bio,
      externalActiveCount: input.externalActiveCount,
      externalUniversities: input.externalUniversities,
      isAvailableForNew: member.localActiveCount + input.externalActiveCount < cap,
      updatedAt: nowIso(),
    };
    db.faculty = db.faculty.map((f) => (f.id === member.id ? updated : f));
    this.appendAuditLog(db, {
      actorName: updated.fullName,
      actorRole: 'faculty',
      action: 'تحديث الملف الأكاديمي ونصاب الإشراف الخارجي',
      entityType: 'faculty',
      entityId: updated.id,
      details: `التخصصات: ${updated.specializations.join('، ')} | النصاب: ${updated.localActiveCount + updated.externalActiveCount}/${cap}`,
    });
    this.saveState(db);
    return updated;
  }

  async getSystemSettings(): Promise<SystemSettings> {
    return this.loadState().settings;
  }

  async updateSystemSettings(input: UpdateSystemSettingsInput): Promise<SystemSettings> {
    const db = this.loadState();
    const updated: SystemSettings = {
      ...input,
      updatedAt: nowIso(),
    };
    db.settings = updated;
    this.appendAuditLog(db, {
      actorName: 'د. زايد العربي خليفة',
      actorRole: 'coordinator',
      action: 'تحديث الثوابت الأكاديمية وإعدادات النظام',
      entityType: 'settings',
      entityId: 'system-settings',
      details: `الفصل: ${updated.activeSemester} | السقف الوطني: ${updated.nationalSupervisionCap} | التحكيم السري: ${updated.blindReviewWindowDays} يوماً`,
    });
    this.saveState(db);
    return updated;
  }

  async getUserProfile(userId: string): Promise<UserProfileRecord | null> {
    const db = this.loadState();
    const faculty = db.faculty.find((f) => f.id === userId);
    if (faculty) {
      return {
        userId: faculty.id,
        role: faculty.isCoordinator ? 'coordinator' : 'faculty',
        fullName: faculty.fullName,
        email: faculty.email,
        phone: faculty.phone,
        departmentOrTrack: faculty.department,
        rankOrSemester: faculty.rank,
        bio: faculty.bio ?? '',
        specializations: faculty.specializations,
        localActiveCount: faculty.localActiveCount,
        externalActiveCount: faculty.externalActiveCount,
        externalUniversities: faculty.externalUniversities,
        updatedAt: faculty.updatedAt,
      };
    }

    const student = db.students.find((s) => s.id === userId);
    if (student) {
      return {
        userId: student.id,
        role: 'student',
        fullName: student.fullName,
        email: student.email,
        phone: student.phone,
        departmentOrTrack: student.track,
        rankOrSemester: student.enrollmentSemester,
        registrationNumber: student.registrationNumber,
        gpa: student.gpa,
        specializations: [],
        localActiveCount: 0,
        externalActiveCount: 0,
        externalUniversities: [],
        updatedAt: student.updatedAt,
      };
    }

    return null;
  }

  async updateUserProfile(input: UpdateUserProfileInput): Promise<UserProfileRecord> {
    const db = this.loadState();
    const trimmedName = input.fullName.trim();
    const trimmedEmail = input.email.trim();
    const trimmedPhone = input.phone.trim();
    if (trimmedName.length < 3) {
      throw new Error('يرجى إدخال الاسم الكامل بشكل صحيح.');
    }
    if (!trimmedEmail.includes('@')) {
      throw new Error('يرجى إدخال بريد إلكتروني جامعي صالح.');
    }

    const facultyIdx = db.faculty.findIndex((f) => f.id === input.userId);
    if (facultyIdx !== -1 && db.faculty[facultyIdx]) {
      const member = db.faculty[facultyIdx];
      const cap = db.settings.nationalSupervisionCap;
      const nextSpecs = input.specializations ?? member.specializations;
      if (nextSpecs.length < 3 || nextSpecs.length > 5) {
        throw new Error('يرجى إدخال من 3 إلى 5 وسوم تخصصية دقيقة لتفعيل المطابقة الذكية.');
      }
      const nextExt = Math.max(
        0,
        Math.trunc(input.externalActiveCount ?? member.externalActiveCount),
      );
      if (member.localActiveCount + nextExt > cap) {
        throw new Error(`تجاوز السقف الوطني للإشراف (${cap}/${cap} طلاب على مستوى الجامعات الليبية)`);
      }

      const updatedFaculty: FacultyMember = {
        ...member,
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        bio: input.bio?.trim() ?? member.bio,
        specializations: nextSpecs,
        externalActiveCount: nextExt,
        externalUniversities: input.externalUniversities ?? member.externalUniversities,
        isAvailableForNew: member.localActiveCount + nextExt < cap,
        updatedAt: nowIso(),
      };
      db.faculty[facultyIdx] = updatedFaculty;

      this.appendAuditLog(db, {
        actorName: updatedFaculty.fullName,
        actorRole: updatedFaculty.isCoordinator ? 'coordinator' : 'faculty',
        action: 'UPDATE_PERSONAL_PROFILE',
        entityType: 'faculty',
        entityId: updatedFaculty.id,
        details: `تحديث البيانات الشخصية والملف الأكاديمي (${updatedFaculty.email}).`,
      });

      this.saveState(db);
      const profile = await this.getUserProfile(updatedFaculty.id);
      if (!profile) throw new Error('تعذر قراءة الملف المحدث');
      return profile;
    }

    const stuIdx = db.students.findIndex((s) => s.id === input.userId);
    if (stuIdx !== -1 && db.students[stuIdx]) {
      const stu = db.students[stuIdx];
      const updatedStu: Student = {
        ...stu,
        fullName: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        updatedAt: nowIso(),
      };
      db.students[stuIdx] = updatedStu;
      this.appendAuditLog(db, {
        actorName: updatedStu.fullName,
        actorRole: 'student',
        action: 'UPDATE_STUDENT_PROFILE',
        entityType: 'student',
        entityId: updatedStu.id,
        details: `تحديث البيانات الشخصية للطالب (${updatedStu.email}).`,
      });
      this.saveState(db);
      const profile = await this.getUserProfile(updatedStu.id);
      if (!profile) throw new Error('تعذر قراءة الملف المحدث');
      return profile;
    }

    throw new Error('لم يتم العثور على ملف المستخدم.');
  }

  async changeUserPassword(input: ChangePasswordInput): Promise<{ success: boolean; updatedAt: string }> {
    const db = this.loadState();
    if (input.currentPassword.trim().length < 4) {
      throw new Error('يرجى إدخال كلمة المرور الحالية.');
    }
    if (input.newPassword.trim().length < 8) {
      throw new Error('كلمة المرور الجديدة يجب أن تتكون من 8 خانات على الأقل.');
    }
    const profile = await this.getUserProfile(input.userId);
    const ts = nowIso();
    this.appendAuditLog(db, {
      actorName: profile?.fullName ?? 'مستخدم المنصة',
      actorRole: profile?.role ?? 'faculty',
      action: 'PASSWORD_UPDATED',
      entityType: 'security',
      entityId: input.userId,
      details: 'تم تحديث كلمة المرور بنجاح وفق سياسة أمان جامعة الزاوية.',
    });
    this.saveState(db);
    return { success: true, updatedAt: ts };
  }

  async listUserDocuments(userId: string): Promise<PersonalDocument[]> {
    const db = this.loadState();
    return (db.userDocuments ?? []).filter((doc) => doc.userId === userId);
  }

  async addUserDocument(input: AddUserDocumentInput): Promise<PersonalDocument> {
    const db = this.loadState();
    const doc: PersonalDocument = {
      id: generateId('doc'),
      userId: input.userId,
      title: input.title.trim() || input.fileName,
      category: input.category,
      fileName: input.fileName,
      sizeLabel: input.sizeLabel,
      formCode: input.formCode,
      uploadedAt: nowIso(),
    };
    db.userDocuments = [doc, ...(db.userDocuments ?? [])];
    this.saveState(db);
    return doc;
  }

  async removeUserDocument(userId: string, docId: string): Promise<void> {
    const db = this.loadState();
    db.userDocuments = (db.userDocuments ?? []).filter(
      (doc) => !(doc.userId === userId && doc.id === docId),
    );
    this.saveState(db);
  }

  async getUserPreferences(userId: string): Promise<UserPreferences> {
    const db = this.loadState();
    const storage = getSafeStorage();
    const savedFont = storage?.getItem(`masar_font_scale_${userId}`);
    const validFont =
      savedFont === '100' || savedFont === '112.5' || savedFont === '125' ? savedFont : undefined;

    const existing = db.userPreferences?.[userId];
    if (existing) {
      return {
        ...existing,
        fontScale: validFont ?? existing.fontScale,
      };
    }

    return {
      userId,
      fontScale: validFont ?? '100',
      emailAlerts: true,
      whatsappAlerts: true,
      deadlineReminders: true,
      updatedAt: nowIso(),
    };
  }

  async updateUserPreferences(input: UpdateUserPreferencesInput): Promise<UserPreferences> {
    const db = this.loadState();
    const current = await this.getUserPreferences(input.userId);
    const updated: UserPreferences = {
      userId: input.userId,
      fontScale: input.fontScale ?? current.fontScale,
      emailAlerts: input.emailAlerts ?? current.emailAlerts,
      whatsappAlerts: input.whatsappAlerts ?? current.whatsappAlerts,
      deadlineReminders: input.deadlineReminders ?? current.deadlineReminders,
      updatedAt: nowIso(),
    };
    db.userPreferences = {
      ...(db.userPreferences ?? {}),
      [input.userId]: updated,
    };

    const storage = getSafeStorage();
    if (storage && input.fontScale) {
      try {
        storage.setItem(`masar_font_scale_${input.userId}`, updated.fontScale);
      } catch {
        // Ignore storage quota errors
      }
    }

    this.saveState(db);
    return updated;
  }

  async listNotifications(role?: DemoRole): Promise<MasarNotification[]> {
    const db = this.loadState();
    const items = db.notifications ?? [];
    if (!role) return items;
    return items.filter((item) => item.targetRoles.includes(role));
  }

  async markNotificationRead(id: string): Promise<void> {
    const db = this.loadState();
    db.notifications = (db.notifications ?? []).map((item) =>
      item.id === id ? { ...item, read: true } : item,
    );
    this.saveState(db);
  }

  async markAllNotificationsRead(role?: DemoRole): Promise<void> {
    const db = this.loadState();
    db.notifications = (db.notifications ?? []).map((item) =>
      !role || item.targetRoles.includes(role) ? { ...item, read: true } : item,
    );
    this.saveState(db);
  }

  private readonly mockVersions = new Map<string, ThesisVersion[]>();
  private readonly mockComments = new Map<string, ThesisComment[]>();

  async listThesisVersions(thesisId: string): Promise<ThesisVersion[]> {
    return this.mockVersions.get(thesisId) ?? [];
  }

  async addThesisVersion(input: AddThesisVersionInput): Promise<ThesisVersion> {
    const existing = this.mockVersions.get(input.thesisId) ?? [];
    const created: ThesisVersion = {
      id: generateId('ver'),
      thesisId: input.thesisId,
      versionNumber: existing.length + 1,
      fileName: input.fileName,
      fileSizeBytes: input.fileSizeBytes,
      fileUrl: input.fileUrl,
      storageType: input.storageType,
      uploadedAt: nowIso(),
    };
    this.mockVersions.set(input.thesisId, [...existing, created]);
    return created;
  }

  async listThesisComments(thesisId: string): Promise<ThesisComment[]> {
    return this.mockComments.get(thesisId) ?? [];
  }

  async addThesisComment(input: AddThesisCommentInput): Promise<ThesisComment> {
    const existing = this.mockComments.get(input.thesisId) ?? [];
    const created: ThesisComment = {
      id: generateId('cmt'),
      thesisId: input.thesisId,
      versionId: input.versionId,
      authorId: 'fac-01',
      authorName: 'د. زايد العربي خليفة',
      authorRole: 'coordinator',
      pageRef: input.pageRef,
      body: input.body,
      status: 'open',
      createdAt: nowIso(),
    };
    this.mockComments.set(input.thesisId, [created, ...existing]);
    return created;
  }

  async toggleThesisCommentStatus(thesisId: string, commentId: string): Promise<ThesisComment> {
    const existing = this.mockComments.get(thesisId) ?? [];
    let updated: ThesisComment | null = null;
    const next = existing.map((c) => {
      if (c.id !== commentId) return c;
      updated = { ...c, status: c.status === 'resolved' ? 'open' : 'resolved' };
      return updated;
    });
    this.mockComments.set(thesisId, next);
    if (!updated) throw new Error('لم يتم العثور على الملاحظة العلمية.');
    return updated;
  }

  async createDefenseSession(input: CreateDefenseSessionInput): Promise<DefenseScheduleSlot> {
    const db = this.loadState();
    const ts = nowIso();
    const created: DefenseScheduleSlot = {
      id: generateId('slot'),
      thesisId: input.thesisId,
      committeeId: input.committeeId,
      roomId: input.roomId,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      status: input.status === 'proposed' ? 'proposed' : 'confirmed',
      createdAt: ts,
      updatedAt: ts,
    };
    db.scheduleSlots = [created, ...db.scheduleSlots];
    this.saveState(db);
    return created;
  }

  async getMyFacultyQuota(): Promise<FacultySelfQuotaDTO> {
    const db = this.loadState();
    const fac = db.faculty[0]!;
    const totalLoad = fac.localActiveCount + fac.externalActiveCount;
    return {
      ...fac,
      zawiaLoad: fac.localActiveCount,
      externalLoad: fac.externalActiveCount,
      totalLoad,
      maxCap: NATIONAL_SUPERVISION_CAP,
      quotaStatus: totalLoad >= 7 ? 'full_cap' : totalLoad >= 6 ? 'near_cap' : 'available',
    };
  }

  async createCoordinatorFaculty(input: CreateCoordinatorFacultyInput): Promise<FacultyMember> {
    const db = this.loadState();
    const ts = nowIso();
    const created: FacultyMember = {
      id: generateId('fac'),
      fullName: input.fullName,
      rank: input.academicRank,
      department: input.department ?? 'قسم هندسة البرمجيات',
      email: input.email,
      phone: input.whatsapp ?? '+218910000000',
      specializations: input.specializations,
      localActiveCount: 0,
      externalActiveCount: input.externalQuota,
      externalUniversities: input.externalUniversities,
      isCoordinator: false,
      isAvailableForNew: input.externalQuota < NATIONAL_SUPERVISION_CAP,
      isActive: true,
      bio: input.bio,
      createdAt: ts,
      updatedAt: ts,
    };
    db.faculty = [created, ...db.faculty];
    this.saveState(db);
    return created;
  }

  async updateCoordinatorFaculty(input: UpdateCoordinatorFacultyInput): Promise<FacultyMember> {
    const db = this.loadState();
    const idx = db.faculty.findIndex((f) => f.id === input.id);
    if (idx === -1) throw new Error('عضو هيئة التدريس غير موجود');
    const existing = db.faculty[idx]!;
    const updated: FacultyMember = {
      ...existing,
      fullName: input.fullName ?? existing.fullName,
      rank: input.academicRank ?? existing.rank,
      department: input.department ?? existing.department,
      specializations: input.specializations ?? existing.specializations,
      externalActiveCount: input.externalQuota ?? existing.externalActiveCount,
      externalUniversities: input.externalUniversities ?? existing.externalUniversities,
      phone: input.whatsapp ?? existing.phone,
      bio: input.bio ?? existing.bio,
      updatedAt: nowIso(),
    };
    db.faculty[idx] = updated;
    this.saveState(db);
    return updated;
  }

  async toggleCoordinatorFacultyStatus(id: string, isActive: boolean): Promise<FacultyMember> {
    const db = this.loadState();
    const idx = db.faculty.findIndex((f) => f.id === id);
    if (idx === -1) throw new Error('عضو هيئة التدريس غير موجود');
    const updated: FacultyMember = { ...db.faculty[idx]!, isActive, updatedAt: nowIso() };
    db.faculty[idx] = updated;
    this.saveState(db);
    return updated;
  }

  async createCoordinatorStudent(input: CreateCoordinatorStudentInput): Promise<Student> {
    const db = this.loadState();
    const ts = nowIso();
    const created: Student = {
      id: generateId('stu'),
      registrationNumber: input.studentNumber,
      fullName: input.fullName,
      email: input.email,
      phone: input.whatsapp ?? '+218920000000',
      track: input.specialization,
      enrollmentSemester: input.enrollmentSemester ?? 'خريف 2026',
      gpa: input.gpa,
      isActive: true,
      createdAt: ts,
      updatedAt: ts,
    };
    db.students = [created, ...db.students];
    this.saveState(db);
    return created;
  }

  async updateCoordinatorStudent(input: UpdateCoordinatorStudentInput): Promise<Student> {
    const db = this.loadState();
    const idx = db.students.findIndex((s) => s.id === input.id);
    if (idx === -1) throw new Error('الطالب غير موجود');
    const existing = db.students[idx]!;
    const updated: Student = {
      ...existing,
      fullName: input.fullName ?? existing.fullName,
      registrationNumber: input.studentNumber ?? existing.registrationNumber,
      gpa: input.gpa ?? existing.gpa,
      track: input.specialization ?? existing.track,
      enrollmentSemester: input.enrollmentSemester ?? existing.enrollmentSemester,
      phone: input.whatsapp ?? existing.phone,
      updatedAt: nowIso(),
    };
    db.students[idx] = updated;
    this.saveState(db);
    return updated;
  }

  async toggleCoordinatorStudentStatus(id: string, isActive: boolean): Promise<Student> {
    const db = this.loadState();
    const idx = db.students.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('الطالب غير موجود');
    const updated: Student = { ...db.students[idx]!, isActive, updatedAt: nowIso() };
    db.students[idx] = updated;
    this.saveState(db);
    return updated;
  }

  async createCoordinatorRoom(input: CreateCoordinatorRoomInput): Promise<DefenseRoom> {
    const db = this.loadState();
    const ts = nowIso();
    const created: DefenseRoom = {
      id: generateId('room'),
      code: input.code,
      name: input.name,
      building: input.building,
      capacity: input.capacity,
      hasProjector: input.hasProjector ?? true,
      hasVideoConf: input.hasVideoConf ?? false,
      status: input.isAvailable === false ? 'maintenance' : 'available',
      createdAt: ts,
      updatedAt: ts,
    };
    db.rooms = [created, ...db.rooms];
    this.saveState(db);
    return created;
  }

  async updateCoordinatorRoom(input: UpdateCoordinatorRoomInput): Promise<DefenseRoom> {
    const db = this.loadState();
    const idx = db.rooms.findIndex((r) => r.id === input.id);
    if (idx === -1) throw new Error('القاعة غير موجودة');
    const existing = db.rooms[idx]!;
    const updated: DefenseRoom = {
      ...existing,
      code: input.code ?? existing.code,
      name: input.name ?? existing.name,
      building: input.building ?? existing.building,
      capacity: input.capacity ?? existing.capacity,
      hasProjector: input.hasProjector ?? existing.hasProjector,
      hasVideoConf: input.hasVideoConf ?? existing.hasVideoConf,
      status: input.isAvailable === undefined ? existing.status : input.isAvailable ? 'available' : 'maintenance',
      updatedAt: nowIso(),
    };
    db.rooms[idx] = updated;
    this.saveState(db);
    return updated;
  }

  async issueBlindReview(input: { thesisId: string; reviewerAlias?: string }): Promise<Form23BlindReview> {
    const db = this.loadState();
    const ts = nowIso();
    const created: Form23BlindReview = {
      id: generateId('br'),
      thesisId: input.thesisId,
      token: `blind-tok-${Date.now()}`,
      anonymousCode: `ZU-BLIND-2026-${Math.floor(100 + Math.random() * 899)}`,
      reviewerAlias: input.reviewerAlias ?? 'محكم علمي سري',
      assignedAt: ts,
      dueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      status: 'pending',
      recommendation: null,
      comments: null,
      submittedAt: null,
      createdAt: ts,
      updatedAt: ts,
    };
    db.blindReviews = [created, ...db.blindReviews];
    this.saveState(db);
    return created;
  }

  async updateThesisStatus(input: {
    thesisId: string;
    status: 'active' | 'frozen' | 'completed' | 'withdrawn';
  }): Promise<Thesis> {
    const db = this.loadState();
    const idx = db.theses.findIndex((t) => t.id === input.thesisId);
    if (idx === -1) throw new Error('الرسالة غير موجودة');
    const existing = db.theses[idx]!;
    const updated: Thesis = {
      ...existing,
      status: input.status,
      stage: input.status === 'completed' ? 'completed_form25' : existing.stage,
      updatedAt: nowIso(),
    };
    db.theses[idx] = updated;
    this.saveState(db);
    return updated;
  }
}
