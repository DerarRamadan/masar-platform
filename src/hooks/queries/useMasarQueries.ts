import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DemoRole, ThesisStage } from '@/domain/schemas';
import {
  masarRepository,
  type AddThesisCommentInput,
  type AddThesisVersionInput,
  type AddUserDocumentInput,
  type AssignSupervisorInput,
  type BulkAssignSupervisorInput,
  type ChangePasswordInput,
  type CreateCoordinatorFacultyInput,
  type CreateCoordinatorRoomInput,
  type CreateCoordinatorStudentInput,
  type CreateDefenseSessionInput,
  type CreateThesisProposalInput,
  type ImportCsvRecordsInput,
  type SaveCommitteeForm17Input,
  type SubmitBlindReviewInput,
  type SubmitExaminerDecisionInput,
  type SubmitForm10Input,
  type SubmitForm19Input,
  type ToggleForm6FreezeInput,
  type UpdateCoordinatorFacultyInput,
  type UpdateCoordinatorRoomInput,
  type UpdateCoordinatorStudentInput,
  type UpdateExternalQuotaInput,
  type UpdateFacultySelfProfileInput,
  type UpdateSystemSettingsInput,
  type UpdateUserPreferencesInput,
  type UpdateUserProfileInput,
} from '@/repositories';
import { useUiStore } from '@/stores/useUiStore';
import { masarKeys } from './queryKeys';

const DEFAULT_STALE_TIME = 15_000;
const DEFAULT_GC_TIME = 5 * 60_000;

export function useMasarSnapshot() {
  const role = useUiStore((s) => s.demoRole);
  return useQuery({
    queryKey: masarKeys.snapshot(),
    queryFn: () => masarRepository.getSnapshot(),
    enabled: role === 'coordinator',
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useFacultyList() {
  return useQuery({
    queryKey: masarKeys.faculty(),
    queryFn: () => masarRepository.listFaculty(),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useMyFacultyQuota(enabled = true) {
  const role = useUiStore((s) => s.demoRole);
  return useQuery({
    queryKey: masarKeys.myFacultyQuota(),
    queryFn: () => masarRepository.getMyFacultyQuota(),
    enabled: enabled && (role === 'faculty' || role === 'coordinator'),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useFacultyProfile(id: string | undefined) {
  return useQuery({
    queryKey: masarKeys.facultyDetail(id ?? ''),
    queryFn: () => masarRepository.getFacultyById(id ?? ''),
    enabled: Boolean(id),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useStudentsList() {
  const role = useUiStore((s) => s.demoRole);
  return useQuery({
    queryKey: masarKeys.students(),
    queryFn: () => masarRepository.listStudents(),
    enabled: role === 'coordinator' || role === 'faculty',
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useStudentDetail(id: string | undefined) {
  return useQuery({
    queryKey: masarKeys.studentDetail(id ?? ''),
    queryFn: () => masarRepository.getStudentById(id ?? ''),
    enabled: Boolean(id),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useThesesList(filters?: {
  stage?: ThesisStage | 'all';
  search?: string;
  involvement?: 'all' | 'supervised' | 'committee';
}) {
  return useQuery({
    queryKey: masarKeys.thesesFiltered(filters),
    queryFn: () => masarRepository.listTheses(filters),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useThesisDetail(id: string | undefined) {
  return useQuery({
    queryKey: masarKeys.thesisDetail(id ?? ''),
    queryFn: () => masarRepository.getThesisById(id ?? ''),
    enabled: Boolean(id),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useThesisVersions(thesisId: string | undefined) {
  return useQuery({
    queryKey: masarKeys.thesisVersions(thesisId ?? ''),
    queryFn: () => masarRepository.listThesisVersions(thesisId ?? ''),
    enabled: Boolean(thesisId),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useAddThesisVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddThesisVersionInput) => masarRepository.addThesisVersion(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisVersions(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useThesisComments(thesisId: string | undefined) {
  return useQuery({
    queryKey: masarKeys.thesisComments(thesisId ?? ''),
    queryFn: () => masarRepository.listThesisComments(thesisId ?? ''),
    enabled: Boolean(thesisId),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useAddThesisComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddThesisCommentInput) => masarRepository.addThesisComment(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisComments(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useToggleThesisCommentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ thesisId, commentId }: { thesisId: string; commentId: string }) =>
      masarRepository.toggleThesisCommentStatus(thesisId, commentId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisComments(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useCreateDefenseSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDefenseSessionInput) => masarRepository.createDefenseSession(input),
    onSuccess: (_data, variables) => {
      useUiStore.getState().setCurrentPage(1);
      void queryClient.invalidateQueries({ queryKey: masarKeys.scheduleSlots() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.committees() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.notificationsRoot() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useBlindReviewsList() {
  const role = useUiStore((s) => s.demoRole);
  return useQuery({
    queryKey: masarKeys.blindReviews(),
    queryFn: () => masarRepository.listBlindReviews(),
    enabled: role === 'coordinator',
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useBlindReviewByToken(token: string | undefined) {
  return useQuery({
    queryKey: masarKeys.blindReviewToken(token ?? ''),
    queryFn: () => masarRepository.getBlindReviewByToken(token ?? ''),
    enabled: Boolean(token),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useCommittees() {
  return useQuery({
    queryKey: masarKeys.committees(),
    queryFn: () => masarRepository.listCommittees(),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useExaminerInvite(token: string | undefined) {
  return useQuery({
    queryKey: masarKeys.examinerInvite(token ?? ''),
    queryFn: () => masarRepository.getExaminerInviteByToken(token ?? ''),
    enabled: Boolean(token),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useForm19List() {
  const role = useUiStore((s) => s.demoRole);
  return useQuery({
    queryKey: masarKeys.form19(),
    queryFn: () => masarRepository.listForm19Availability(),
    enabled: role === 'coordinator' || role === 'faculty',
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useRooms() {
  return useQuery({
    queryKey: masarKeys.rooms(),
    queryFn: () => masarRepository.listRooms(),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useScheduleSlots() {
  return useQuery({
    queryKey: masarKeys.scheduleSlots(),
    queryFn: () => masarRepository.listScheduleSlots(),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useAuditLogs() {
  const role = useUiStore((s) => s.demoRole);
  return useQuery({
    queryKey: masarKeys.auditLogs(),
    queryFn: () => masarRepository.listAuditLogs(),
    enabled: role === 'coordinator',
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useMatchRecommendations(thesisId?: string) {
  const role = useUiStore((s) => s.demoRole);
  return useQuery({
    queryKey: masarKeys.matchRecommendations(thesisId),
    queryFn: () => masarRepository.getMatchRecommendations(thesisId),
    enabled: role === 'coordinator',
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useAsyncJobPolling(jobId: string | null) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: masarKeys.asyncJob(jobId ?? ''),
    queryFn: async () => {
      const job = await masarRepository.getJobStatus(jobId ?? '');
      if (job?.status === 'completed') {
        void queryClient.invalidateQueries({ queryKey: masarKeys.scheduleSlots() });
        void queryClient.invalidateQueries({ queryKey: masarKeys.matchRecommendationsRoot() });
        void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
      }
      return job;
    },
    enabled: Boolean(jobId),
    staleTime: 0,
    gcTime: DEFAULT_GC_TIME,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!status || status === 'queued' || status === 'running') {
        return 1_200;
      }
      return false;
    },
  });
}

export function useAssignSupervisor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AssignSupervisorInput) => masarRepository.assignSupervisor(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useBulkAssignSupervisor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BulkAssignSupervisorInput) => masarRepository.bulkAssignSupervisor(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useToggleForm6Freeze() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ToggleForm6FreezeInput) => masarRepository.toggleForm6Freeze(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useSubmitForm10() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitForm10Input) => masarRepository.submitForm10Evaluation(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useToggleChecklistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ thesisId, itemId }: { thesisId: string; itemId: string }) =>
      masarRepository.toggleRevisionChecklistItem(thesisId, itemId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
    },
  });
}

export function useCreateProposal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateThesisProposalInput) => masarRepository.createThesisProposal(input),
    onSuccess: () => {
      useUiStore.getState().setCurrentPage(1);
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useUpdateExternalQuota() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateExternalQuotaInput) =>
      masarRepository.updateFacultyExternalQuota(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.facultyDetail(variables.facultyId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useSubmitBlindReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitBlindReviewInput) => masarRepository.submitBlindReviewByToken(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.blindReviews() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.blindReviewToken(variables.token) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.notificationsRoot() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useIssueBlindReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { thesisId: string; reviewerAlias?: string }) =>
      masarRepository.issueBlindReview(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.blindReviews() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.notificationsRoot() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useUpdateThesisStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { thesisId: string; status: 'active' | 'frozen' | 'completed' | 'withdrawn' }) =>
      masarRepository.updateThesisStatus(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.myFacultyQuota() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.notificationsRoot() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useSaveCommittee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveCommitteeForm17Input) => masarRepository.saveCommitteeForm17(input),
    onSuccess: (_data, variables) => {
      useUiStore.getState().setCurrentPage(1);
      void queryClient.invalidateQueries({ queryKey: masarKeys.committees() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.thesisDetail(variables.thesisId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.notificationsRoot() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useSubmitExaminerDecision() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitExaminerDecisionInput) =>
      masarRepository.submitExaminerDecisionByToken(input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.committees() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.examinerInvite(variables.token) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useSubmitForm19() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitForm19Input) => masarRepository.submitForm19Availability(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.form19() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useImportCsv() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ImportCsvRecordsInput) => masarRepository.importCsvRecords(input),
    onSuccess: () => {
      useUiStore.getState().setCurrentPage(1);
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.rooms() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.students() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useStartAsyncJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: { type: 'ortools_schedule' | 'smart_matching'; thesisId?: string }) =>
      params.type === 'ortools_schedule'
        ? masarRepository.startOrToolsScheduleJob()
        : masarRepository.startSmartMatchingJob(params.thesisId),
    onSuccess: (job) => {
      queryClient.setQueryData(masarKeys.asyncJob(job.jobId), job);
    },
  });
}

export function useResetDemoData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => masarRepository.resetDemoData(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.all });
    },
  });
}

export function useSystemSettings() {
  return useQuery({
    queryKey: masarKeys.settings(),
    queryFn: () => masarRepository.getSystemSettings(),
    staleTime: 60_000,
    gcTime: 300_000,
  });
}

export function useUpdateSystemSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateSystemSettingsInput) => masarRepository.updateSystemSettings(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.settings() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useUpdateFacultySelfProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateFacultySelfProfileInput) => masarRepository.updateFacultySelfProfile(input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.facultyDetail(updated.id) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.userProfile(updated.id) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useUserProfile(userId: string) {
  return useQuery({
    queryKey: masarKeys.userProfile(userId),
    queryFn: () => masarRepository.getUserProfile(userId),
    enabled: Boolean(userId),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useUpdateUserProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateUserProfileInput) => masarRepository.updateUserProfile(input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.userProfile(updated.userId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.userPreferences(updated.userId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.myFacultyQuota() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.facultyDetail(updated.userId) });
      void queryClient.invalidateQueries({ queryKey: masarKeys.students() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useChangeUserPassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ChangePasswordInput) => masarRepository.changeUserPassword(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useUserDocuments(userId: string) {
  return useQuery({
    queryKey: masarKeys.userDocuments(userId),
    queryFn: () => masarRepository.listUserDocuments(userId),
    enabled: Boolean(userId),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useAddUserDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddUserDocumentInput) => masarRepository.addUserDocument(input),
    onSuccess: (_data, variables) => {
      useUiStore.getState().setCurrentPage(1);
      void queryClient.invalidateQueries({ queryKey: masarKeys.userDocuments(variables.userId) });
    },
  });
}

export function useRemoveUserDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, docId }: { userId: string; docId: string }) =>
      masarRepository.removeUserDocument(userId, docId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.userDocuments(variables.userId) });
    },
  });
}

export function useUserPreferences(userId: string) {
  return useQuery({
    queryKey: masarKeys.userPreferences(userId),
    queryFn: () => masarRepository.getUserPreferences(userId),
    enabled: Boolean(userId),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useUpdateUserPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateUserPreferencesInput) => masarRepository.updateUserPreferences(input),
    onSuccess: (updated) => {
      queryClient.setQueryData(masarKeys.userPreferences(updated.userId), updated);
    },
  });
}

export function useNotifications(role?: DemoRole) {
  return useQuery({
    queryKey: masarKeys.notifications(role),
    queryFn: () => masarRepository.listNotifications(role),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useMarkNotificationRead(_role?: DemoRole) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => masarRepository.markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.notificationsRoot() });
    },
  });
}

export function useMarkAllNotificationsRead(role?: DemoRole) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => masarRepository.markAllNotificationsRead(role),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.notificationsRoot() });
    },
  });
}

export function useCreateCoordinatorFaculty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCoordinatorFacultyInput) =>
      masarRepository.createCoordinatorFaculty(input),
    onSuccess: () => {
      useUiStore.getState().setCurrentPage(1);
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.snapshot() });
    },
  });
}

export function useUpdateCoordinatorFaculty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCoordinatorFacultyInput) =>
      masarRepository.updateCoordinatorFaculty(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.myFacultyQuota() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useToggleCoordinatorFacultyStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      masarRepository.toggleCoordinatorFacultyStatus(id, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.faculty() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.myFacultyQuota() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useCreateCoordinatorStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCoordinatorStudentInput) =>
      masarRepository.createCoordinatorStudent(input),
    onSuccess: () => {
      useUiStore.getState().setCurrentPage(1);
      void queryClient.invalidateQueries({ queryKey: masarKeys.students() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.snapshot() });
    },
  });
}

export function useUpdateCoordinatorStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCoordinatorStudentInput) =>
      masarRepository.updateCoordinatorStudent(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.students() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useToggleCoordinatorStudentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      masarRepository.toggleCoordinatorStudentStatus(id, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.students() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useCreateCoordinatorRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCoordinatorRoomInput) =>
      masarRepository.createCoordinatorRoom(input),
    onSuccess: () => {
      useUiStore.getState().setCurrentPage(1);
      void queryClient.invalidateQueries({ queryKey: masarKeys.rooms() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.snapshot() });
    },
  });
}

export function useUpdateCoordinatorRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCoordinatorRoomInput) =>
      masarRepository.updateCoordinatorRoom(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.rooms() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}
