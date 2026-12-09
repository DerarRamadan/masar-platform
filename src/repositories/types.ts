import type { AnonymizedBlindReviewDTO } from '@/domain/rules';
import type {
  AcademicRank,
  AsyncJob,
  AuditLogEntry,
  BlindReviewRecommendation,
  DefenseCommittee,
  DefenseRoom,
  DefenseScheduleSlot,
  DemoRole,
  FacultyMember,
  FontScale,
  Form10Decision,
  Form10Evaluation,
  Form19Availability,
  Form23BlindReview,
  MasarDatabaseState,
  MasarNotification,
  MatchRecommendation,
  PersonalDocument,
  PreferredDateSlot,
  Student,
  SystemSettings,
  Thesis,
  ThesisComment,
  ThesisStage,
  ThesisVersion,
  UserPreferences,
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
  reportAttachment?: {
    fileName: string;
    fileSizeBytes: number;
    mimeType: string;
  } | null;
}

export interface SaveCommitteeForm17Input {
  id?: string;
  thesisId: string;
  chairId: string;
  supervisorId: string;
  internalExaminerId: string;
  externalExaminerName: string;
  externalExaminerUniversity: string;
  externalExaminerNationalId: string;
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
  preferredDates?: PreferredDateSlot[];
  submittedAt?: string | null;
}

export interface SubmitExaminerDecisionInput {
  token: string;
  status: 'confirmed' | 'submitted';
  preferredDate?: string | null;
  preferredDates?: PreferredDateSlot[];
  notes: string;
  isEdit?: boolean;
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

export interface UserProfileRecord {
  userId: string;
  role: 'coordinator' | 'faculty' | 'student';
  fullName: string;
  email: string;
  phone: string;
  departmentOrTrack: string;
  rankOrSemester: string;
  registrationNumber?: string;
  gpa?: number;
  bio?: string;
  specializations: string[];
  localActiveCount: number;
  externalActiveCount: number;
  externalUniversities: string[];
  updatedAt: string;
}

export interface UpdateUserProfileInput {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  bio?: string;
  specializations?: string[];
  externalActiveCount?: number;
  externalUniversities?: string[];
}

export interface ChangePasswordInput {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

export interface AddUserDocumentInput {
  userId: string;
  title: string;
  category: string;
  fileName: string;
  sizeLabel: string;
  formCode?: string;
}

export interface UpdateUserPreferencesInput {
  userId: string;
  fontScale?: FontScale;
  emailAlerts?: boolean;
  whatsappAlerts?: boolean;
  deadlineReminders?: boolean;
}

export interface AddThesisVersionInput {
  thesisId: string;
  fileName: string;
  fileSizeBytes: number;
  storageType: 'upload' | 'drive';
  fileUrl: string;
}

export interface AddThesisCommentInput {
  thesisId: string;
  versionId: string;
  pageRef: string;
  body: string;
}

export interface CreateDefenseSessionInput {
  thesisId: string;
  roomId: string;
  committeeId: string;
  date: string;
  startTime: string;
  endTime: string;
  status?: 'proposed' | 'confirmed' | 'completed';
}

export interface FacultySelfQuotaDTO extends FacultyMember {
  zawiaLoad: number;
  externalLoad: number;
  totalLoad: number;
  maxCap: number;
  quotaStatus: 'available' | 'near_cap' | 'full_cap';
}

export interface CreateCoordinatorFacultyInput {
  fullName: string;
  email: string;
  initialPassword: string;
  academicRank: AcademicRank;
  department?: string;
  specializations: string[];
  externalQuota: number;
  externalUniversities: string[];
  whatsapp?: string;
  bio?: string;
}

export interface UpdateCoordinatorFacultyInput {
  id: string;
  fullName?: string;
  academicRank?: AcademicRank;
  department?: string;
  specializations?: string[];
  externalQuota?: number;
  externalUniversities?: string[];
  whatsapp?: string;
  bio?: string;
}

export interface CreateCoordinatorStudentInput {
  fullName: string;
  email: string;
  initialPassword: string;
  studentNumber: string;
  gpa: number;
  specialization: string;
  enrollmentSemester?: string;
  whatsapp?: string;
}

export interface UpdateCoordinatorStudentInput {
  id: string;
  fullName?: string;
  studentNumber?: string;
  gpa?: number;
  specialization?: string;
  enrollmentSemester?: string;
  whatsapp?: string;
}

export interface CreateCoordinatorRoomInput {
  code: string;
  name: string;
  building: string;
  capacity: number;
  hasProjector?: boolean;
  hasVideoConf?: boolean;
  isAvailable?: boolean;
}

export interface UpdateCoordinatorRoomInput {
  id: string;
  code?: string;
  name?: string;
  building?: string;
  capacity?: number;
  hasProjector?: boolean;
  hasVideoConf?: boolean;
  isAvailable?: boolean;
  force?: boolean;
}

export interface IMasarRepository {
  getSnapshot(): Promise<MasarDatabaseState>;
  resetDemoData(): Promise<MasarDatabaseState>;

  listFaculty(): Promise<FacultyMember[]>;
  getMyFacultyQuota(): Promise<FacultySelfQuotaDTO>;
  getFacultyById(id: string): Promise<FacultyMember | null>;
  updateFacultyExternalQuota(input: UpdateExternalQuotaInput): Promise<FacultyMember>;
  updateFacultySelfProfile(input: UpdateFacultySelfProfileInput): Promise<FacultyMember>;
  createCoordinatorFaculty(input: CreateCoordinatorFacultyInput): Promise<FacultyMember>;
  updateCoordinatorFaculty(input: UpdateCoordinatorFacultyInput): Promise<FacultyMember>;
  toggleCoordinatorFacultyStatus(id: string, isActive: boolean): Promise<FacultyMember>;
  getSystemSettings(): Promise<SystemSettings>;
  updateSystemSettings(input: UpdateSystemSettingsInput): Promise<SystemSettings>;

  getUserProfile(userId: string): Promise<UserProfileRecord | null>;
  updateUserProfile(input: UpdateUserProfileInput): Promise<UserProfileRecord>;
  changeUserPassword(input: ChangePasswordInput): Promise<{ success: boolean; updatedAt: string }>;
  listUserDocuments(userId: string): Promise<PersonalDocument[]>;
  addUserDocument(input: AddUserDocumentInput): Promise<PersonalDocument>;
  removeUserDocument(userId: string, docId: string): Promise<void>;
  getUserPreferences(userId: string): Promise<UserPreferences>;
  updateUserPreferences(input: UpdateUserPreferencesInput): Promise<UserPreferences>;
  listNotifications(role?: DemoRole): Promise<MasarNotification[]>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(role?: DemoRole): Promise<void>;

  listStudents(): Promise<Student[]>;
  getStudentById(id: string): Promise<Student | null>;
  createCoordinatorStudent(input: CreateCoordinatorStudentInput): Promise<Student>;
  updateCoordinatorStudent(input: UpdateCoordinatorStudentInput): Promise<Student>;
  toggleCoordinatorStudentStatus(id: string, isActive: boolean): Promise<Student>;

  listTheses(filters?: { stage?: ThesisStage | 'all'; search?: string; involvement?: 'all' | 'supervised' | 'committee' }): Promise<Thesis[]>;
  getThesisById(id: string): Promise<Thesis | null>;
  createThesisProposal(input: CreateThesisProposalInput): Promise<Thesis>;
  assignSupervisor(input: AssignSupervisorInput): Promise<Thesis>;
  bulkAssignSupervisor(input: BulkAssignSupervisorInput): Promise<BulkAssignResult>;
  toggleForm6Freeze(input: ToggleForm6FreezeInput): Promise<Thesis>;
  issueBlindReview(input: { thesisId: string; reviewerAlias?: string }): Promise<Form23BlindReview>;
  updateThesisStatus(input: { thesisId: string; status: 'active' | 'frozen' | 'completed' | 'withdrawn' }): Promise<Thesis>;
  submitForm10Evaluation(input: SubmitForm10Input): Promise<Form10Evaluation>;
  listThesisVersions(thesisId: string): Promise<ThesisVersion[]>;
  addThesisVersion(input: AddThesisVersionInput): Promise<ThesisVersion>;
  listThesisComments(thesisId: string): Promise<ThesisComment[]>;
  addThesisComment(input: AddThesisCommentInput): Promise<ThesisComment>;
  toggleThesisCommentStatus(thesisId: string, commentId: string): Promise<ThesisComment>;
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
  createCoordinatorRoom(input: CreateCoordinatorRoomInput): Promise<DefenseRoom>;
  updateCoordinatorRoom(input: UpdateCoordinatorRoomInput): Promise<DefenseRoom>;
  importCsvRecords(input: ImportCsvRecordsInput): Promise<ImportCsvResult>;

  listScheduleSlots(): Promise<DefenseScheduleSlot[]>;
  createDefenseSession(input: CreateDefenseSessionInput): Promise<DefenseScheduleSlot>;
  listAuditLogs(): Promise<AuditLogEntry[]>;

  startOrToolsScheduleJob(): Promise<AsyncJob>;
  startSmartMatchingJob(thesisId?: string): Promise<AsyncJob>;
  getJobStatus(jobId: string): Promise<AsyncJob | null>;
  getMatchRecommendations(thesisId?: string): Promise<MatchRecommendation[]>;
}
