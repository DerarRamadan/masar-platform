import type { ThesisStage } from '@/domain/schemas';

export const masarKeys = {
  all: ['masar'] as const,
  snapshot: () => [...masarKeys.all, 'snapshot'] as const,

  faculty: () => [...masarKeys.all, 'faculty'] as const,
  facultyDetail: (id: string) => [...masarKeys.faculty(), id] as const,

  students: () => [...masarKeys.all, 'students'] as const,
  studentDetail: (id: string) => [...masarKeys.students(), id] as const,

  theses: () => [...masarKeys.all, 'theses'] as const,
  thesesFiltered: (filters?: { stage?: ThesisStage | 'all'; search?: string }) =>
    [...masarKeys.theses(), filters ?? {}] as const,
  thesisDetail: (id: string) => [...masarKeys.theses(), 'detail', id] as const,

  blindReviews: () => [...masarKeys.all, 'blindReviews'] as const,
  blindReviewToken: (token: string) => [...masarKeys.blindReviews(), 'token', token] as const,

  committees: () => [...masarKeys.all, 'committees'] as const,
  examinerInvite: (token: string) => [...masarKeys.committees(), 'examiner', token] as const,

  form19: () => [...masarKeys.all, 'form19'] as const,
  rooms: () => [...masarKeys.all, 'rooms'] as const,
  scheduleSlots: () => [...masarKeys.all, 'scheduleSlots'] as const,
  auditLogs: () => [...masarKeys.all, 'auditLogs'] as const,
  settings: () => [...masarKeys.all, 'settings'] as const,

  matchRecommendations: (thesisId?: string) =>
    [...masarKeys.all, 'matchRecommendations', thesisId ?? 'all'] as const,
  asyncJob: (jobId: string) => [...masarKeys.all, 'asyncJob', jobId] as const,
};
