import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// ============================================================================
// MASAR 9-TABLE SQLITE ARCHITECTURE (R19 + R15)
// ============================================================================

// 1. users (merges users + faculty_profiles + user_documents)
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  passwordHash: text('password_hash').notNull().default(''),
  role: text('role', { enum: ['coordinator', 'faculty', 'student'] }).notNull().default('student'),
  academicDegree: text('academic_degree').notNull().default('طالب دراسات عليا'),
  department: text('department').notNull().default('قسم هندسة البرمجيات'),
  whatsapp: text('whatsapp').notNull().default('+218910000000'),
  registrationNumber: text('registration_number'),
  enrollmentSemester: text('enrollment_semester'),
  gpa: real('gpa'),
  fontSizeScale: text('font_size_scale', { enum: ['100', '112.5', '125'] }).notNull().default('100'),
  emailAlerts: integer('email_alerts', { mode: 'boolean' }).notNull().default(true),
  whatsappAlerts: integer('whatsapp_alerts', { mode: 'boolean' }).notNull().default(true),
  deadlineReminders: integer('deadline_reminders', { mode: 'boolean' }).notNull().default(true),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  specializationTags: text('specialization_tags').notNull().default('[]'),
  externalSupervisionsCount: integer('external_supervisions_count').notNull().default(0),
  externalUniversities: text('external_universities').notNull().default('[]'),
  bio: text('bio'),
  maxCap: integer('max_cap').notNull().default(7),
  isCoordinator: integer('is_coordinator', { mode: 'boolean' }).notNull().default(false),
  isAvailableForNew: integer('is_available_for_new', { mode: 'boolean' }).notNull().default(true),
  documentsJson: text('documents_json').notNull().default('[]'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
});

// 2. auth_tokens (merges sessions + verifications + external_tokens)
export const authTokens = sqliteTable('auth_tokens', {
  id: text('id').primaryKey(),
  tokenHash: text('token_hash').notNull().unique(),
  tokenType: text('token_type', {
    enum: ['session', 'reset', 'blind_review', 'external_examiner'],
  }).notNull(),
  userId: text('user_id').references(() => users.id, { onDelete: 'cascade' }),
  thesisId: text('thesis_id').references(() => theses.id, { onDelete: 'cascade' }),
  anonymousCode: text('anonymous_code'),
  anonymousAlias: text('anonymous_alias'),
  status: text('status', {
    enum: ['active', 'pending', 'submitted', 'revoked', 'expired'],
  })
    .notNull()
    .default('active'),
  payloadJson: text('payload_json').notNull().default('{}'),
  expiresAt: text('expires_at').notNull(),
  revokedAt: text('revoked_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 3. theses (merges theses + local supervisions + form_checklists + match_recommendations)
export const theses = sqliteTable('theses', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  abstract: text('abstract').notNull(),
  keywords: text('keywords').notNull().default('[]'),
  studentId: text('student_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  primarySupervisorId: text('primary_supervisor_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  coSupervisorId: text('co_supervisor_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  preferredSupervisorId: text('preferred_supervisor_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  rankedSupervisorIds: text('ranked_supervisor_ids').notNull().default('[]'),
  stage: integer('stage').notNull().default(1),
  stageKey: text('stage_key').notNull().default('proposal_form3'),
  status: text('status', { enum: ['active', 'frozen', 'completed', 'withdrawn'] })
    .notNull()
    .default('active'),
  startedAt: text('started_at').notNull(),
  expectedDays: integer('expected_days').notNull().default(365),
  isFrozen: integer('is_frozen', { mode: 'boolean' }).notNull().default(false),
  frozenAt: text('frozen_at'),
  unfrozenAt: text('unfrozen_at'),
  accumulatedFrozenDays: integer('accumulated_frozen_days').notNull().default(0),
  frozenReason: text('frozen_reason'),
  frozenSemesters: integer('frozen_semesters').notNull().default(0),
  formsCompleted: text('forms_completed').notNull().default('[]'),
  revisionChecklist: text('revision_checklist').notNull().default('[]'),
  matchRecommendationsJson: text('match_recommendations_json').notNull().default('[]'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 4. thesis_versions (immutable PDF/Drive versions)
export const thesisVersions = sqliteTable('thesis_versions', {
  id: text('id').primaryKey(),
  thesisId: text('thesis_id')
    .notNull()
    .references(() => theses.id, { onDelete: 'cascade' }),
  versionNumber: integer('version_number').notNull(),
  fileName: text('file_name').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  fileUrl: text('file_url').notNull(),
  storageType: text('storage_type', { enum: ['upload', 'drive'] }).notNull(),
  uploadedAt: text('uploaded_at').notNull(),
});

// 5. thesis_comments (page-referenced review comments)
export const thesisComments = sqliteTable('thesis_comments', {
  id: text('id').primaryKey(),
  thesisId: text('thesis_id')
    .notNull()
    .references(() => theses.id, { onDelete: 'cascade' }),
  versionId: text('version_id')
    .notNull()
    .references(() => thesisVersions.id, { onDelete: 'cascade' }),
  authorId: text('author_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  pageRef: text('page_ref').notNull(),
  body: text('body').notNull(),
  status: text('status', { enum: ['open', 'resolved'] }).notNull().default('open'),
  createdAt: text('created_at').notNull(),
});

// 6. academic_forms (merges form10_reports + form19_availability)
export const academicForms = sqliteTable('academic_forms', {
  id: text('id').primaryKey(),
  formType: text('form_type', { enum: ['form10', 'form19'] }).notNull(),
  thesisId: text('thesis_id')
    .notNull()
    .references(() => theses.id, { onDelete: 'cascade' }),
  facultyId: text('faculty_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  semester: text('semester'),
  decision: text('decision'),
  payloadJson: text('payload_json').notNull().default('{}'),
  notes: text('notes').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 7. defenses (merges committees + committee_members + defense_sessions)
export const defenses = sqliteTable('defenses', {
  id: text('id').primaryKey(),
  thesisId: text('thesis_id')
    .notNull()
    .references(() => theses.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['seminar', 'defense'] }).notNull().default('defense'),
  chairId: text('chair_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  supervisorId: text('supervisor_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  internalExaminerId: text('internal_examiner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  externalExaminerName: text('external_examiner_name').notNull(),
  externalExaminerUniversity: text('external_examiner_university').notNull(),
  externalExaminerNationalId: text('external_examiner_national_id'),
  externalExaminerToken: text('external_examiner_token').notNull().unique(),
  externalExaminerStatus: text('external_examiner_status', {
    enum: ['pending', 'confirmed', 'submitted'],
  })
    .notNull()
    .default('pending'),
  externalExaminerPreferredDate: text('external_examiner_preferred_date'),
  externalExaminerNotes: text('external_examiner_notes'),
  form17Status: text('form17_status', { enum: ['draft', 'approved'] }).notNull().default('draft'),
  committeeStatus: text('committee_status', { enum: ['active', 'superseded', 'cancelled'] })
    .notNull()
    .default('active'),
  sessionStatus: text('session_status', {
    enum: ['proposed', 'confirmed', 'completed', 'cancelled'],
  }),
  roomId: text('room_id'),
  date: text('date'),
  startTime: text('start_time'),
  endTime: text('end_time'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 8. notifications (isolated high-frequency inbox)
export const notifications = sqliteTable('notifications', {
  id: text('id').primaryKey(),
  targetRoles: text('target_roles').notNull().default('[]'),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'),
  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

// 9. system_ops (merges rooms + system_settings + audit_logs + async_jobs)
export const systemOps = sqliteTable('system_ops', {
  id: text('id').primaryKey(),
  recordType: text('record_type', { enum: ['room', 'setting', 'audit', 'job'] }).notNull(),
  refKey: text('ref_key'),
  actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
  entityType: text('entity_type'),
  entityId: text('entity_id'),
  status: text('status'),
  payloadJson: text('payload_json').notNull().default('{}'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const schema = {
  users,
  authTokens,
  theses,
  thesisVersions,
  thesisComments,
  academicForms,
  defenses,
  notifications,
  systemOps,
};

export type MasarSchema = typeof schema;
