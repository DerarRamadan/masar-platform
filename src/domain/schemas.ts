import { z } from 'zod';

export const DemoRoleSchema = z.enum([
  'coordinator',
  'faculty',
  'student',
  'blind_reviewer',
  'external_examiner',
]);
export type DemoRole = z.infer<typeof DemoRoleSchema>;

export const AcademicRankSchema = z.enum([
  'أستاذ',
  'أستاذ مشارك',
  'أستاذ مساعد',
  'محاضر',
]);
export type AcademicRank = z.infer<typeof AcademicRankSchema>;

export const ThesisStageSchema = z.enum([
  'proposal_form3',
  'supervisor_assignment_form13',
  'progress_form10',
  'blind_review_form23',
  'defense_scheduled_form17',
  'completed_form25',
]);
export type ThesisStage = z.infer<typeof ThesisStageSchema>;

export const OfficialFormTypeSchema = z.enum([
  'form3',
  'form6',
  'form10',
  'form12',
  'form13',
  'form17',
  'form19',
  'form21',
  'form22',
  'form23',
  'form25',
]);
export type OfficialFormType = z.infer<typeof OfficialFormTypeSchema>;

export const Form10DecisionSchema = z.enum([
  'excellent_progress',
  'good_progress',
  'minor_revisions',
  'needs_attention',
  'warning_issued',
  'recommend_freeze',
]);
export type Form10Decision = z.infer<typeof Form10DecisionSchema>;

export const BlindReviewRecommendationSchema = z.enum([
  'accept_as_is',
  'accept_minor_revisions',
  'major_revisions',
  'reject',
]);
export type BlindReviewRecommendation = z.infer<typeof BlindReviewRecommendationSchema>;

export const FacultyMemberSchema = z.object({
  id: z.string().min(1),
  fullName: z.string().min(1),
  rank: AcademicRankSchema,
  department: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(1),
  specializations: z.array(z.string()),
  localActiveCount: z.number().int().min(0),
  externalActiveCount: z.number().int().min(0),
  externalUniversities: z.array(z.string()),
  isCoordinator: z.boolean(),
  isAvailableForNew: z.boolean(),
  isAvailableForSupervision: z.boolean().optional(),
  isActive: z.boolean().optional(),
  bio: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type FacultyMember = z.infer<typeof FacultyMemberSchema>;

export const StudentSchema = z.object({
  id: z.string().min(1),
  registrationNumber: z.string().min(1),
  fullName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(1),
  track: z.string().min(1),
  enrollmentSemester: z.string().min(1),
  gpa: z.number().min(0).max(4),
  isActive: z.boolean().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Student = z.infer<typeof StudentSchema>;

export const Form6FreezeSchema = z.object({
  isFrozen: z.boolean(),
  frozenAt: z.string().nullable(),
  unfrozenAt: z.string().nullable(),
  accumulatedFrozenDays: z.number().int().min(0),
  reason: z.string().nullable(),
});
export type Form6Freeze = z.infer<typeof Form6FreezeSchema>;

export const Form10EvaluationSchema = z.object({
  id: z.string().min(1),
  thesisId: z.string().min(1),
  facultyId: z.string().min(1),
  monthLabel: z.string().min(1),
  decision: Form10DecisionSchema,
  notes: z.string(),
  submittedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Form10Evaluation = z.infer<typeof Form10EvaluationSchema>;

export const Form23BlindReviewSchema = z.object({
  id: z.string().min(1),
  thesisId: z.string().min(1),
  token: z.string().min(1),
  anonymousCode: z.string().min(1),
  reviewerAlias: z.string().min(1),
  assignedAt: z.string(),
  dueAt: z.string(),
  status: z.enum(['pending', 'submitted', 'overdue']),
  recommendation: BlindReviewRecommendationSchema.nullable(),
  comments: z.string().nullable(),
  submittedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Form23BlindReview = z.infer<typeof Form23BlindReviewSchema>;

export const RevisionChecklistItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  done: z.boolean(),
  itemKey: z.string().optional(),
  completedAt: z.string().nullable().optional(),
  autoUpdated: z.boolean().optional(),
});
export type RevisionChecklistItem = z.infer<typeof RevisionChecklistItemSchema>;

export const BlindReviewAttachmentSchema = z.object({
  fileName: z.string().min(1),
  fileSizeBytes: z.number().int().nonnegative(),
  mimeType: z.string().min(1),
});
export type BlindReviewAttachment = z.infer<typeof BlindReviewAttachmentSchema>;

export const ThesisBlindReviewSummarySchema = z.object({
  blindCode: z.string().min(1),
  anonymousAlias: z.string().min(1),
  status: z.enum(['pending', 'submitted', 'overdue']),
  dueAt: z.string(),
  submittedAt: z.string().nullable(),
  recommendation: BlindReviewRecommendationSchema.nullable(),
  comments: z.string().nullable(),
  reportAttachment: BlindReviewAttachmentSchema.nullable().optional(),
});
export type ThesisBlindReviewSummary = z.infer<typeof ThesisBlindReviewSummarySchema>;

export const ThesisSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  abstract: z.string().min(1),
  keywords: z.array(z.string()),
  studentId: z.string().min(1),
  supervisorId: z.string().nullable(),
  coSupervisorId: z.string().nullable(),
  preferredSupervisorId: z.string().nullable().optional(),
  rankedSupervisorIds: z.array(z.string()).optional(),
  stage: ThesisStageSchema,
  status: z.enum(['active', 'frozen', 'completed', 'withdrawn']).optional(),
  startedAt: z.string(),
  expectedDays: z.number().int().positive(),
  form6Freeze: Form6FreezeSchema,
  form10History: z.array(Form10EvaluationSchema),
  blindReviewId: z.string().nullable(),
  blindReview: ThesisBlindReviewSummarySchema.nullable().optional(),
  committeeId: z.string().nullable(),
  defenseSlotId: z.string().nullable(),
  formsCompleted: z.array(z.string()),
  revisionChecklist: z.array(RevisionChecklistItemSchema),
  facultyRole: z.enum(['supervisor', 'committee_member']).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Thesis = z.infer<typeof ThesisSchema>;

export const ThesisVersionSchema = z.object({
  id: z.string().min(1),
  thesisId: z.string().min(1),
  versionNumber: z.number().int().positive(),
  fileName: z.string().min(1),
  fileSizeBytes: z.number().int().nonnegative(),
  fileUrl: z.string().min(1),
  storageType: z.enum(['upload', 'drive']),
  uploadedAt: z.string(),
});
export type ThesisVersion = z.infer<typeof ThesisVersionSchema>;

export const ThesisCommentSchema = z.object({
  id: z.string().min(1),
  thesisId: z.string().min(1),
  versionId: z.string().min(1),
  authorId: z.string().min(1),
  authorName: z.string().optional(),
  authorRole: z.string().optional(),
  pageRef: z.string().min(1),
  body: z.string().min(1),
  status: z.enum(['open', 'resolved']),
  createdAt: z.string(),
});
export type ThesisComment = z.infer<typeof ThesisCommentSchema>;

export const DefenseCommitteeSchema = z.object({
  id: z.string().min(1),
  thesisId: z.string().min(1),
  chairId: z.string().min(1),
  supervisorId: z.string().min(1),
  internalExaminerId: z.string().min(1),
  externalExaminerName: z.string().min(1),
  externalExaminerUniversity: z.string().min(1),
  externalExaminerToken: z.string().min(1),
  externalExaminerStatus: z.enum(['pending', 'confirmed', 'submitted']).default('pending'),
  externalExaminerPreferredDate: z.string().nullable().default(null),
  externalExaminerNotes: z.string().nullable().default(null),
  form17Status: z.enum(['draft', 'approved']),
  approvedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DefenseCommittee = z.infer<typeof DefenseCommitteeSchema>;

export const PreferredDateSlotSchema = z.object({
  date: z.string().min(1),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
});
export type PreferredDateSlot = z.infer<typeof PreferredDateSlotSchema>;

export const Form19AvailabilitySchema = z.object({
  id: z.string().min(1),
  facultyId: z.string().min(1),
  thesisId: z.string().min(1),
  preferredDates: z.array(PreferredDateSlotSchema).min(1).max(3),
  submittedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Form19Availability = z.infer<typeof Form19AvailabilitySchema>;

export const DefenseRoomSchema = z.object({
  id: z.string().min(1),
  code: z.string().optional(),
  name: z.string().min(1),
  building: z.string().min(1),
  capacity: z.number().int().positive(),
  hasProjector: z.boolean(),
  hasVideoConf: z.boolean(),
  status: z.enum(['available', 'maintenance']),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DefenseRoom = z.infer<typeof DefenseRoomSchema>;

export const DefenseScheduleSlotSchema = z.object({
  id: z.string().min(1),
  thesisId: z.string().min(1),
  committeeId: z.string().min(1),
  roomId: z.string().min(1),
  date: z.string().min(1),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  status: z.enum(['proposed', 'confirmed']),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DefenseScheduleSlot = z.infer<typeof DefenseScheduleSlotSchema>;

export const MatchRecommendationSchema = z.object({
  id: z.string().min(1),
  thesisId: z.string().min(1),
  facultyId: z.string().min(1),
  tfidfScore: z.number().min(0).max(1),
  embeddingScore: z.number().min(0).max(1),
  combinedScore: z.number().min(0).max(1),
  algorithmRank: z.number().int().positive(),
  matchedKeywords: z.array(z.string()),
  explanation: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type MatchRecommendation = z.infer<typeof MatchRecommendationSchema>;

export const AsyncJobSchema = z.object({
  id: z.string().min(1),
  jobId: z.string().min(1),
  type: z.enum(['ortools_schedule', 'smart_matching']),
  status: z.enum(['queued', 'running', 'completed', 'failed']),
  progress: z.number().min(0).max(100),
  stepLabel: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().nullable(),
  resultSummary: z.string().nullable(),
});
export type AsyncJob = z.infer<typeof AsyncJobSchema>;

export const AuditLogEntrySchema = z.object({
  id: z.string().min(1),
  actorName: z.string().min(1),
  actorRole: DemoRoleSchema,
  action: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string().min(1),
  details: z.string().min(1),
  timestamp: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;


export const SystemSettingsSchema = z.object({
  activeSemester: z.string().min(2),
  nationalSupervisionCap: z.number().int().min(1).max(15),
  blindReviewWindowDays: z.number().int().min(7).max(90),
  matchingWeights: z.object({
    w1: z.number().min(0).max(1),
    w2: z.number().min(0).max(1),
    w3: z.number().min(0).max(1),
  }),
  pdfHeaderUniversity: z.string().min(2),
  pdfHeaderFaculty: z.string().min(2),
  pdfHeaderDepartment: z.string().min(2),
  updatedAt: z.string(),
});
export type SystemSettings = z.infer<typeof SystemSettingsSchema>;

export const FontScaleSchema = z.enum(['100', '112.5', '125']);
export type FontScale = z.infer<typeof FontScaleSchema>;

export const UserPreferencesSchema = z.object({
  userId: z.string().min(1),
  fontScale: FontScaleSchema.default('100'),
  emailAlerts: z.boolean().default(true),
  whatsappAlerts: z.boolean().default(true),
  deadlineReminders: z.boolean().default(true),
  updatedAt: z.string(),
});
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

export const PersonalDocumentSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  title: z.string().min(1),
  category: z.string().min(1),
  fileName: z.string().min(1),
  sizeLabel: z.string().min(1),
  formCode: z.string().optional(),
  uploadedAt: z.string(),
});
export type PersonalDocument = z.infer<typeof PersonalDocumentSchema>;

export const MasarNotificationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
  category: z.enum(['blind_review', 'proposal', 'form10', 'schedule']),
  severity: z.enum(['info', 'warning', 'urgent']),
  href: z.string().min(1),
  createdAt: z.string(),
  read: z.boolean(),
  targetRoles: z.array(DemoRoleSchema),
});
export type MasarNotification = z.infer<typeof MasarNotificationSchema>;

export const MasarDatabaseStateSchema = z.object({
  settings: SystemSettingsSchema,
  version: z.literal('1.0.0'),
  updatedAt: z.string(),
  faculty: z.array(FacultyMemberSchema),
  students: z.array(StudentSchema),
  theses: z.array(ThesisSchema),
  blindReviews: z.array(Form23BlindReviewSchema),
  committees: z.array(DefenseCommitteeSchema),
  form19Availability: z.array(Form19AvailabilitySchema),
  rooms: z.array(DefenseRoomSchema),
  scheduleSlots: z.array(DefenseScheduleSlotSchema),
  matchRecommendations: z.array(MatchRecommendationSchema),
  asyncJobs: z.array(AsyncJobSchema),
  auditLogs: z.array(AuditLogEntrySchema),
  userPreferences: z.record(UserPreferencesSchema).default({}),
  userDocuments: z.array(PersonalDocumentSchema).default([]),
  notifications: z.array(MasarNotificationSchema).default([]),
});
export type MasarDatabaseState = z.infer<typeof MasarDatabaseStateSchema>;

export const THESIS_STAGE_LABELS: Record<ThesisStage, string> = {
  proposal_form3: 'اعتماد خطة البحث (نموذج 13) وتجديد القيد (نموذج 3)',
  supervisor_assignment_form13: 'تسمية المشرف الأول والثاني (نموذج 13)',
  progress_form10: 'المتابعة الدورية (نموذج 10)',
  blind_review_form23: 'التحكيم السري (نموذج 23)',
  defense_scheduled_form17: 'تشكيل اللجنة والمناقشة (نموذج 17)',
  completed_form25: 'إجازة الرسالة والإنهاء (نموذج 25)',
};

export const FORM10_DECISION_LABELS: Record<Form10Decision, string> = {
  excellent_progress: 'تقدم ممتاز',
  good_progress: 'تقدم جيد',
  minor_revisions: 'تعديلات طفيفة مطلوبة',
  needs_attention: 'يحتاج متابعة مكثفة',
  warning_issued: 'إنذار أكاديمي أول',
  recommend_freeze: 'توصية بإيقاف قيد (نموذج 6)',
};

export const BLIND_REVIEW_RECOMMENDATION_LABELS: Record<BlindReviewRecommendation, string> = {
  accept_as_is: 'قبول الرسالة كما هي',
  accept_minor_revisions: 'قبول مع تعديلات طفيفة',
  major_revisions: 'إعادة المراجعة بعد تعديلات جوهرية',
  reject: 'عدم إجازة الرسالة',
};

export const DEMO_ROLE_LABELS: Record<DemoRole, string> = {
  coordinator: 'منسق القسم',
  faculty: 'عضو هيئة تدريس',
  student: 'طالب دراسات عليا',
  blind_reviewer: 'محكم سري (نموذج 23)',
  external_examiner: 'ممتحن خارجي (نموذج 19/22)',
};
