import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ThesisStage } from '@/domain/schemas';
import {
  masarRepository,
  type AssignSupervisorInput,
  type BulkAssignSupervisorInput,
  type CreateThesisProposalInput,
  type ImportCsvRecordsInput,
  type SaveCommitteeForm17Input,
  type SubmitBlindReviewInput,
  type SubmitExaminerDecisionInput,
  type SubmitForm10Input,
  type SubmitForm19Input,
  type ToggleForm6FreezeInput,
  type UpdateExternalQuotaInput,
  type UpdateFacultySelfProfileInput,
  type UpdateSystemSettingsInput,
} from '@/repositories';
import { masarKeys } from './queryKeys';

const DEFAULT_STALE_TIME = 15_000;
const DEFAULT_GC_TIME = 5 * 60_000;

export function useMasarSnapshot() {
  return useQuery({
    queryKey: masarKeys.snapshot(),
    queryFn: () => masarRepository.getSnapshot(),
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
  return useQuery({
    queryKey: masarKeys.students(),
    queryFn: () => masarRepository.listStudents(),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useThesesList(filters?: { stage?: ThesisStage | 'all'; search?: string }) {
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

export function useBlindReviewsList() {
  return useQuery({
    queryKey: masarKeys.blindReviews(),
    queryFn: () => masarRepository.listBlindReviews(),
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
  return useQuery({
    queryKey: masarKeys.form19(),
    queryFn: () => masarRepository.listForm19Availability(),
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
  return useQuery({
    queryKey: masarKeys.auditLogs(),
    queryFn: () => masarRepository.listAuditLogs(),
    staleTime: DEFAULT_STALE_TIME,
    gcTime: DEFAULT_GC_TIME,
  });
}

export function useMatchRecommendations(thesisId?: string) {
  return useQuery({
    queryKey: masarKeys.matchRecommendations(thesisId),
    queryFn: () => masarRepository.getMatchRecommendations(thesisId),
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
        void queryClient.invalidateQueries({ queryKey: masarKeys.matchRecommendations() });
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
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}

export function useSaveCommittee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveCommitteeForm17Input) => masarRepository.saveCommitteeForm17(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: masarKeys.committees() });
      void queryClient.invalidateQueries({ queryKey: masarKeys.theses() });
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
      void queryClient.invalidateQueries({ queryKey: masarKeys.auditLogs() });
    },
  });
}
