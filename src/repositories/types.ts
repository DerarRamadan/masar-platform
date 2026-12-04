import type { AnonymizedBlindReviewDTO } from '@/domain/rules';
import type {
  AsyncJob,
  AuditLogEntry,
  BlindReviewRecommendation,
  DefenseCommittee,
  DefenseRoom,
  DefenseScheduleSlot,
  DemoRole,
  FacultyMember,
  Form10Decision,
  Form10Evaluation,
  Form19Availability,
  Form23BlindReview,
  MasarDatabaseState,
  MatchRecommendation,
  PreferredDateSlot,
  Student,
  SystemSettings,
  Thesis,
  ThesisStage,
} from '@/domain/schemas';

export interface CreateThesisProposalInput {
  title: string;
  abstract: string;
  keywords: string[];
  studentId: string;
  preferredSupervisorId?: string | null;
  rankedSupervisorIds?: string[];
}

export interface AssignSupervisorInput {
  thesisId: string;
  supervisorId: string;
  actorName?: string;
  actorRole?: DemoRole;
}

export interface BulkAssignSupervisorInput {
  thesisIds: string[];
  supervisorId: string;
  actorName?: string;
  actorRole?: DemoRole;
}

export interface BulkAssignResult {
  assignedIds: string[];
  rejectedIds: string[];
  errorMessage: string | null;
}

export interface ToggleForm6FreezeInput {
  thesisId: string;
  reason?: string;
  actorName?: string;
  actorRole?: DemoRole;
}

export interface SubmitForm10Input {
  thesisId: string;
  facultyId: string;
  monthLabel: string;
  decision: Form10Decision;
  notes: string;
}

export interface UpdateExternalQuotaInput {
  facultyId: string;
  externalActiveCount: number;
  externalUniversities: string[];
}

export interface SubmitBlindReviewInput {
  token: string;
  recommendation: BlindReviewRecommendation;
  comments: string;
}

export interface SaveCommitteeForm17Input {
  id?: string;
  thesisId: string;
  chairId: string;
  supervisorId: string;
  internalExaminerId: string;
  externalExaminerName: string;
  externalExaminerUniversity: string;
  form17Status: 'draft' | 'approved';
}

export interface ExaminerInviteDTO {
  committee: DefenseCommittee;
  thesisTitle: string;
  thesisCode: string;
  studentName: string;
  supervisorName: string;
  chairName: string;
  internalExaminerName: string;
  scheduledSlot: DefenseScheduleSlot | null;
  room: DefenseRoom | null;
}

export interface SubmitExaminerDecisionInput {
  token: string;
  status: 'confirmed' | 'submitted';
  preferredDate?: string | null;
  notes: string;
}

export interface SubmitForm19Input {
  facultyId: string;
  thesisId: string;
  preferredDates: PreferredDateSlot[];
}

export interface ImportCsvRecordsInput {
  target: 'faculty' | 'rooms' | 'students';
  rows: Record<string, string>[];
}

export interface ImportCsvResult {
  importedCount: number;
  skippedCount: number;
  errors: string[];
}

export interface ThesisWithRelations extends Thesis {
  student: Student | null;
  supervisor: FacultyMember | null;
}


export interface UpdateFacultySelfProfileInput {
  facultyId: string;
  specializations: string[];
  phone: string;
  bio?: string;
  externalActiveCount: number;
  externalUniversities: string[];
}

export interface UpdateSystemSettingsInput {
  activeSemester: string;
  nationalSupervisionCap: number;
  blindReviewWindowDays: number;
  matchingWeights: { w1: number; w2: number; w3: number };
  pdfHeaderUniversity: string;
  pdfHeaderFaculty: string;
  pdfHeaderDepartment: string;
}

export interface IMasarRepository {
  getSnapshot(): Promise<MasarDatabaseState>;
  resetDemoData(): Promise<MasarDatabaseState>;

  listFaculty(): Promise<FacultyMember[]>;
  getFacultyById(id: string): Promise<FacultyMember | null>;
  updateFacultyExternalQuota(input: UpdateExternalQuotaInput): Promise<FacultyMember>;
  updateFacultySelfProfile(input: UpdateFacultySelfProfileInput): Promise<FacultyMember>;
  getSystemSettings(): Promise<SystemSettings>;
  updateSystemSettings(input: UpdateSystemSettingsInput): Promise<SystemSettings>;

  listStudents(): Promise<Student[]>;
  getStudentById(id: string): Promise<Student | null>;

  listTheses(filters?: { stage?: ThesisStage | 'all'; search?: string }): Promise<Thesis[]>;
  getThesisById(id: string): Promise<Thesis | null>;
  createThesisProposal(input: CreateThesisProposalInput): Promise<Thesis>;
  assignSupervisor(input: AssignSupervisorInput): Promise<Thesis>;
  bulkAssignSupervisor(input: BulkAssignSupervisorInput): Promise<BulkAssignResult>;
  toggleForm6Freeze(input: ToggleForm6FreezeInput): Promise<Thesis>;
  submitForm10Evaluation(input: SubmitForm10Input): Promise<Form10Evaluation>;
  toggleRevisionChecklistItem(thesisId: string, itemId: string): Promise<Thesis>;

  listBlindReviews(): Promise<Form23BlindReview[]>;
  getBlindReviewByToken(token: string): Promise<AnonymizedBlindReviewDTO | null>;
  submitBlindReviewByToken(input: SubmitBlindReviewInput): Promise<AnonymizedBlindReviewDTO>;

  listCommittees(): Promise<DefenseCommittee[]>;
  saveCommitteeForm17(input: SaveCommitteeForm17Input): Promise<DefenseCommittee>;
  getExaminerInviteByToken(token: string): Promise<ExaminerInviteDTO | null>;
  submitExaminerDecisionByToken(input: SubmitExaminerDecisionInput): Promise<ExaminerInviteDTO>;

  listForm19Availability(): Promise<Form19Availability[]>;
  submitForm19Availability(input: SubmitForm19Input): Promise<Form19Availability>;

  listRooms(): Promise<DefenseRoom[]>;
  importCsvRecords(input: ImportCsvRecordsInput): Promise<ImportCsvResult>;

  listScheduleSlots(): Promise<DefenseScheduleSlot[]>;
  listAuditLogs(): Promise<AuditLogEntry[]>;

  startOrToolsScheduleJob(): Promise<AsyncJob>;
  startSmartMatchingJob(thesisId?: string): Promise<AsyncJob>;
  getJobStatus(jobId: string): Promise<AsyncJob | null>;
  getMatchRecommendations(thesisId?: string): Promise<MatchRecommendation[]>;
}
