import type { AnonymizedBlindReviewDTO } from '@/domain/rules';
import type {
  AsyncJob,
  AuditLogEntry,
  DefenseCommittee,
  DefenseRoom,
  DefenseScheduleSlot,
  DemoRole,
  FacultyMember,
  FontScale,
  Form10Evaluation,
  Form19Availability,
  Form23BlindReview,
  MasarDatabaseState,
  MasarNotification,
  MatchRecommendation,
  PersonalDocument,
  Student,
  SystemSettings,
  Thesis,
  ThesisComment,
  ThesisStage,
  ThesisVersion,
  UserPreferences,
} from '@/domain/schemas';
import { MasarApiError, type ApiErrorBody } from '@/lib/apiErrors';
import { useUiStore } from '@/stores/useUiStore';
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

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = useUiStore.getState().authToken;
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const rawText = await res.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as unknown;
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const errBody = (parsed ?? {}) as ApiErrorBody;
    const code = errBody.error?.code ?? `HTTP_${res.status}`;
    const message =
      errBody.error?.message ??
      (res.status === 401
        ? 'يرجى تسجيل الدخول للمتابعة.'
        : res.status === 403
          ? 'عذراً، لا تملك الصلاحية الأكاديمية لتنفيذ هذا الإجراء.'
          : 'تعذر إتمام الطلب، يرجى التحقق من البيانات والمحاولة لاحقاً.');
    const fieldErrors = errBody.error?.fieldErrors ?? {};
    throw new MasarApiError(res.status, code, message, fieldErrors);
  }

  return parsed as T;
}

export interface AuthUserDTO {
  id: string;
  email: string;
  fullName: string;
  role: 'coordinator' | 'faculty' | 'student';
  academicDegree: string;
  department: string;
  whatsapp: string;
  fontSizeScale: FontScale;
}

export const masarAuthApi = {
  async login(email: string, password: string): Promise<{ token: string; user: AuthUserDTO }> {
    return apiRequest<{ token: string; user: AuthUserDTO }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  async logout(): Promise<void> {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore logout transport errors on already-expired sessions
    }
  },
  async getMe(): Promise<{ user: AuthUserDTO }> {
    return apiRequest<{ user: AuthUserDTO }>('/api/auth/me');
  },
  async requestPasswordReset(email: string): Promise<{ success: boolean; email: string; message: string }> {
    return apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },
};

export class ApiMasarRepository implements IMasarRepository {
  async getSnapshot(): Promise<MasarDatabaseState> {
    return apiRequest<MasarDatabaseState>('/api/snapshot');
  }

  async resetDemoData(): Promise<MasarDatabaseState> {
    return apiRequest<MasarDatabaseState>('/api/admin/reset-demo', { method: 'POST' });
  }

  async listFaculty(): Promise<FacultyMember[]> {
    return apiRequest<FacultyMember[]>('/api/faculty');
  }

  async getMyFacultyQuota(): Promise<FacultySelfQuotaDTO> {
    return apiRequest<FacultySelfQuotaDTO>('/api/faculty/me/quota');
  }

  async createCoordinatorFaculty(input: CreateCoordinatorFacultyInput): Promise<FacultyMember> {
    return apiRequest<FacultyMember>('/api/coordinator/faculty', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async updateCoordinatorFaculty(input: UpdateCoordinatorFacultyInput): Promise<FacultyMember> {
    const { id, ...body } = input;
    return apiRequest<FacultyMember>(`/api/coordinator/faculty/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  async toggleCoordinatorFacultyStatus(id: string, isActive: boolean): Promise<FacultyMember> {
    return apiRequest<FacultyMember>(`/api/coordinator/faculty/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  }

  async getFacultyById(id: string): Promise<FacultyMember | null> {
    try {
      return await apiRequest<FacultyMember>(`/api/faculty/${encodeURIComponent(id)}`);
    } catch (err) {
      if (err instanceof MasarApiError && err.status === 404) return null;
      throw err;
    }
  }

  async updateFacultyExternalQuota(input: UpdateExternalQuotaInput): Promise<FacultyMember> {
    return apiRequest<FacultyMember>(
      `/api/faculty/${encodeURIComponent(input.facultyId)}/external-quota`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          externalActiveCount: input.externalActiveCount,
          externalUniversities: input.externalUniversities,
        }),
      }
    );
  }

  async updateFacultySelfProfile(input: UpdateFacultySelfProfileInput): Promise<FacultyMember> {
    return apiRequest<FacultyMember>(
      `/api/faculty/${encodeURIComponent(input.facultyId)}/self-profile`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          specializations: input.specializations,
          phone: input.phone,
          bio: input.bio,
          externalActiveCount: input.externalActiveCount,
          externalUniversities: input.externalUniversities,
        }),
      }
    );
  }

  async getSystemSettings(): Promise<SystemSettings> {
    return apiRequest<SystemSettings>('/api/settings');
  }

  async updateSystemSettings(input: UpdateSystemSettingsInput): Promise<SystemSettings> {
    return apiRequest<SystemSettings>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  async getUserProfile(userId: string): Promise<UserProfileRecord | null> {
    try {
      return await apiRequest<UserProfileRecord>(
        `/api/users/${encodeURIComponent(userId)}/profile`
      );
    } catch (err) {
      if (err instanceof MasarApiError && err.status === 404) return null;
      throw err;
    }
  }

  async updateUserProfile(input: UpdateUserProfileInput): Promise<UserProfileRecord> {
    return apiRequest<UserProfileRecord>(
      `/api/users/${encodeURIComponent(input.userId)}/profile`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      }
    );
  }

  async changeUserPassword(
    input: ChangePasswordInput
  ): Promise<{ success: boolean; updatedAt: string }> {
    return apiRequest<{ success: boolean; updatedAt: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async listUserDocuments(userId: string): Promise<PersonalDocument[]> {
    return apiRequest<PersonalDocument[]>(`/api/users/${encodeURIComponent(userId)}/documents`);
  }

  async addUserDocument(input: AddUserDocumentInput): Promise<PersonalDocument> {
    return apiRequest<PersonalDocument>(
      `/api/users/${encodeURIComponent(input.userId)}/documents`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
  }

  async removeUserDocument(userId: string, docId: string): Promise<void> {
    await apiRequest(
      `/api/users/${encodeURIComponent(userId)}/documents/${encodeURIComponent(docId)}`,
      { method: 'DELETE' }
    );
  }

  async getUserPreferences(userId: string): Promise<UserPreferences> {
    return apiRequest<UserPreferences>(`/api/users/${encodeURIComponent(userId)}/preferences`);
  }

  async updateUserPreferences(input: UpdateUserPreferencesInput): Promise<UserPreferences> {
    return apiRequest<UserPreferences>(
      `/api/users/${encodeURIComponent(input.userId)}/preferences`,
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      }
    );
  }

  async listNotifications(role?: DemoRole): Promise<MasarNotification[]> {
    const query = role ? `?role=${encodeURIComponent(role)}` : '';
    return apiRequest<MasarNotification[]>(`/api/notifications${query}`);
  }

  async markNotificationRead(id: string): Promise<void> {
    await apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
  }

  async markAllNotificationsRead(role?: DemoRole): Promise<void> {
    await apiRequest('/api/notifications/read-all', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  }

  async listStudents(): Promise<Student[]> {
    return apiRequest<Student[]>('/api/students');
  }

  async createCoordinatorStudent(input: CreateCoordinatorStudentInput): Promise<Student> {
    return apiRequest<Student>('/api/coordinator/students', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async updateCoordinatorStudent(input: UpdateCoordinatorStudentInput): Promise<Student> {
    const { id, ...body } = input;
    return apiRequest<Student>(`/api/coordinator/students/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  async toggleCoordinatorStudentStatus(id: string, isActive: boolean): Promise<Student> {
    return apiRequest<Student>(`/api/coordinator/students/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  }

  async getStudentById(id: string): Promise<Student | null> {
    try {
      return await apiRequest<Student>(`/api/students/${encodeURIComponent(id)}`);
    } catch (err) {
      if (err instanceof MasarApiError && err.status === 404) return null;
      throw err;
    }
  }

  async listTheses(filters?: {
    stage?: ThesisStage | 'all';
    search?: string;
    involvement?: 'all' | 'supervised' | 'committee';
  }): Promise<Thesis[]> {
    const params = new URLSearchParams();
    if (filters?.stage && filters.stage !== 'all') params.set('stage', filters.stage);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.involvement && filters.involvement !== 'all') params.set('involvement', filters.involvement);
    const qs = params.toString();
    return apiRequest<Thesis[]>(`/api/theses${qs ? `?${qs}` : ''}`);
  }

  async getThesisById(id: string): Promise<Thesis | null> {
    try {
      return await apiRequest<Thesis>(`/api/theses/${encodeURIComponent(id)}`);
    } catch (err) {
      if (err instanceof MasarApiError && err.status === 404) return null;
      throw err;
    }
  }

  async createThesisProposal(input: CreateThesisProposalInput): Promise<Thesis> {
    return apiRequest<Thesis>('/api/theses', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async assignSupervisor(input: AssignSupervisorInput): Promise<Thesis> {
    return apiRequest<Thesis>(`/api/theses/${encodeURIComponent(input.thesisId)}/supervisor`, {
      method: 'PATCH',
      body: JSON.stringify({
        supervisorId: input.supervisorId,
      }),
    });
  }

  async bulkAssignSupervisor(input: BulkAssignSupervisorInput): Promise<BulkAssignResult> {
    return apiRequest<BulkAssignResult>('/api/theses/bulk-assign', {
      method: 'POST',
      body: JSON.stringify({
        thesisIds: input.thesisIds,
        supervisorId: input.supervisorId,
      }),
    });
  }

  async toggleForm6Freeze(input: ToggleForm6FreezeInput): Promise<Thesis> {
    return apiRequest<Thesis>(`/api/theses/${encodeURIComponent(input.thesisId)}/freeze`, {
      method: 'POST',
      body: JSON.stringify({
        reason: input.reason,
      }),
    });
  }

  async issueBlindReview(input: {
    thesisId: string;
    reviewerAlias?: string;
  }): Promise<Form23BlindReview> {
    return apiRequest<Form23BlindReview>(
      `/api/theses/${encodeURIComponent(input.thesisId)}/blind-reviews`,
      {
        method: 'POST',
        body: JSON.stringify({ reviewerAlias: input.reviewerAlias }),
      }
    );
  }

  async updateThesisStatus(input: {
    thesisId: string;
    status: 'active' | 'frozen' | 'completed' | 'withdrawn';
  }): Promise<Thesis> {
    return apiRequest<Thesis>(`/api/theses/${encodeURIComponent(input.thesisId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: input.status }),
    });
  }

  async submitForm10Evaluation(input: SubmitForm10Input): Promise<Form10Evaluation> {
    return apiRequest<Form10Evaluation>(
      `/api/theses/${encodeURIComponent(input.thesisId)}/form10`,
      {
        method: 'POST',
        body: JSON.stringify({
          facultyId: input.facultyId,
          monthLabel: input.monthLabel,
          decision: input.decision,
          notes: input.notes,
        }),
      }
    );
  }

  async listThesisVersions(thesisId: string): Promise<ThesisVersion[]> {
    return apiRequest<ThesisVersion[]>(`/api/theses/${encodeURIComponent(thesisId)}/versions`);
  }

  async addThesisVersion(input: AddThesisVersionInput): Promise<ThesisVersion> {
    return apiRequest<ThesisVersion>(
      `/api/theses/${encodeURIComponent(input.thesisId)}/versions`,
      {
        method: 'POST',
        body: JSON.stringify({
          fileName: input.fileName,
          fileSizeBytes: input.fileSizeBytes,
          storageType: input.storageType,
          fileUrl: input.fileUrl,
        }),
      }
    );
  }

  async listThesisComments(thesisId: string): Promise<ThesisComment[]> {
    return apiRequest<ThesisComment[]>(`/api/theses/${encodeURIComponent(thesisId)}/comments`);
  }

  async addThesisComment(input: AddThesisCommentInput): Promise<ThesisComment> {
    return apiRequest<ThesisComment>(
      `/api/theses/${encodeURIComponent(input.thesisId)}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({
          versionId: input.versionId,
          pageRef: input.pageRef,
          body: input.body,
        }),
      }
    );
  }

  async toggleThesisCommentStatus(thesisId: string, commentId: string): Promise<ThesisComment> {
    return apiRequest<ThesisComment>(
      `/api/theses/${encodeURIComponent(thesisId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'PATCH' }
    );
  }

  async toggleRevisionChecklistItem(thesisId: string, itemId: string): Promise<Thesis> {
    return apiRequest<Thesis>(
      `/api/theses/${encodeURIComponent(thesisId)}/checklist/${encodeURIComponent(itemId)}`,
      { method: 'PATCH' }
    );
  }

  async listBlindReviews(): Promise<Form23BlindReview[]> {
    return apiRequest<Form23BlindReview[]>('/api/blind-reviews');
  }

  async getBlindReviewByToken(token: string): Promise<AnonymizedBlindReviewDTO | null> {
    try {
      return await apiRequest<AnonymizedBlindReviewDTO>(
        `/api/external/blind-review/${encodeURIComponent(token)}`
      );
    } catch (err) {
      if (err instanceof MasarApiError && err.status === 404) return null;
      throw err;
    }
  }

  async submitBlindReviewByToken(input: SubmitBlindReviewInput): Promise<AnonymizedBlindReviewDTO> {
    return apiRequest<AnonymizedBlindReviewDTO>(
      `/api/external/blind-review/${encodeURIComponent(input.token)}`,
      {
        method: 'POST',
        body: JSON.stringify({
          recommendation: input.recommendation,
          comments: input.comments,
          ...(input.reportAttachment !== undefined
            ? { reportAttachment: input.reportAttachment }
            : {}),
        }),
      }
    );
  }

  async listCommittees(): Promise<DefenseCommittee[]> {
    return apiRequest<DefenseCommittee[]>('/api/committees');
  }

  async saveCommitteeForm17(input: SaveCommitteeForm17Input): Promise<DefenseCommittee> {
    return apiRequest<DefenseCommittee>('/api/committees', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async getExaminerInviteByToken(token: string): Promise<ExaminerInviteDTO | null> {
    try {
      return await apiRequest<ExaminerInviteDTO>(
        `/api/external/examiner/${encodeURIComponent(token)}`
      );
    } catch (err) {
      if (err instanceof MasarApiError && err.status === 404) return null;
      throw err;
    }
  }

  async submitExaminerDecisionByToken(
    input: SubmitExaminerDecisionInput
  ): Promise<ExaminerInviteDTO> {
    return apiRequest<ExaminerInviteDTO>(
      `/api/external/examiner/${encodeURIComponent(input.token)}`,
      {
        method: input.isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          status: input.status,
          preferredDate: input.preferredDate,
          preferredDates: input.preferredDates,
          notes: input.notes,
        }),
      }
    );
  }

  async listForm19Availability(): Promise<Form19Availability[]> {
    return apiRequest<Form19Availability[]>('/api/form19');
  }

  async submitForm19Availability(input: SubmitForm19Input): Promise<Form19Availability> {
    return apiRequest<Form19Availability>('/api/form19', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async listRooms(): Promise<DefenseRoom[]> {
    return apiRequest<DefenseRoom[]>('/api/rooms');
  }

  async createCoordinatorRoom(input: CreateCoordinatorRoomInput): Promise<DefenseRoom> {
    return apiRequest<DefenseRoom>('/api/coordinator/rooms', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async updateCoordinatorRoom(input: UpdateCoordinatorRoomInput): Promise<DefenseRoom> {
    const { id, ...body } = input;
    return apiRequest<DefenseRoom>(`/api/coordinator/rooms/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  async importCsvRecords(input: ImportCsvRecordsInput): Promise<ImportCsvResult> {
    return apiRequest<ImportCsvResult>('/api/admin/import-csv', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async listScheduleSlots(): Promise<DefenseScheduleSlot[]> {
    return apiRequest<DefenseScheduleSlot[]>('/api/schedule-slots');
  }

  async createDefenseSession(input: CreateDefenseSessionInput): Promise<DefenseScheduleSlot> {
    return apiRequest<DefenseScheduleSlot>('/api/defense-sessions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  async listAuditLogs(): Promise<AuditLogEntry[]> {
    return apiRequest<AuditLogEntry[]>('/api/audit-logs');
  }

  async startOrToolsScheduleJob(): Promise<AsyncJob> {
    return apiRequest<AsyncJob>('/api/scheduling/run', { method: 'POST', body: '{}' });
  }

  async startSmartMatchingJob(thesisId?: string): Promise<AsyncJob> {
    return apiRequest<AsyncJob>('/api/matching/run', {
      method: 'POST',
      body: JSON.stringify({ thesisId }),
    });
  }

  async getJobStatus(jobId: string): Promise<AsyncJob | null> {
    try {
      return await apiRequest<AsyncJob>(`/api/jobs/${encodeURIComponent(jobId)}`);
    } catch (err) {
      if (err instanceof MasarApiError && err.status === 404) return null;
      throw err;
    }
  }

  async getMatchRecommendations(thesisId?: string): Promise<MatchRecommendation[]> {
    const query = thesisId ? `?thesisId=${encodeURIComponent(thesisId)}` : '';
    return apiRequest<MatchRecommendation[]>(`/api/match-recommendations${query}`);
  }
}
