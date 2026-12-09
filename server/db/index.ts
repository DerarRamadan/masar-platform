import fs from 'node:fs';
import path from 'node:path';
import { Database } from 'bun:sqlite';
import { drizzle, type BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite';
import * as schema from './schema';

export type MasarDb = BunSQLiteDatabase<typeof schema>;

export interface DatabaseBundle {
  sqlite: Database;
  db: MasarDb;
  dbPath: string;
}

export const DEFAULT_DB_PATH = process.env.DATABASE_URL ?? './data/masar.db';

/**
 * Applies the exact 9-table Drizzle SQLite DDL, 8 Partial UNIQUE invariants,
 * and 18 B-Tree performance indexes.
 */
export function applySchemaDdl(sqlite: Database): void {
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(`
    -- 1. users (merges users + faculty_profiles + user_documents)
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      email_verified INTEGER NOT NULL DEFAULT 0,
      image TEXT,
      password_hash TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'student',
      academic_degree TEXT NOT NULL DEFAULT 'طالب دراسات عليا',
      department TEXT NOT NULL DEFAULT 'قسم هندسة البرمجيات',
      whatsapp TEXT NOT NULL DEFAULT '+218910000000',
      registration_number TEXT,
      enrollment_semester TEXT,
      gpa REAL,
      font_size_scale TEXT NOT NULL DEFAULT '100',
      email_alerts INTEGER NOT NULL DEFAULT 1,
      whatsapp_alerts INTEGER NOT NULL DEFAULT 1,
      deadline_reminders INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      specialization_tags TEXT NOT NULL DEFAULT '[]',
      external_supervisions_count INTEGER NOT NULL DEFAULT 0,
      external_universities TEXT NOT NULL DEFAULT '[]',
      bio TEXT,
      max_cap INTEGER NOT NULL DEFAULT 7,
      is_coordinator INTEGER NOT NULL DEFAULT 0,
      is_available_for_new INTEGER NOT NULL DEFAULT 1,
      documents_json TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    -- 2. auth_tokens (merges sessions + verifications + external_tokens)
    CREATE TABLE IF NOT EXISTS auth_tokens (
      id TEXT PRIMARY KEY NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_type TEXT NOT NULL,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      thesis_id TEXT REFERENCES theses(id) ON DELETE CASCADE,
      anonymous_code TEXT,
      anonymous_alias TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      payload_json TEXT NOT NULL DEFAULT '{}',
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 3. theses (merges theses + local supervisions + form_checklists + match_recommendations)
    CREATE TABLE IF NOT EXISTS theses (
      id TEXT PRIMARY KEY NOT NULL,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      abstract TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '[]',
      student_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      primary_supervisor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      co_supervisor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      preferred_supervisor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      ranked_supervisor_ids TEXT NOT NULL DEFAULT '[]',
      stage INTEGER NOT NULL DEFAULT 1,
      stage_key TEXT NOT NULL DEFAULT 'proposal_form3',
      status TEXT NOT NULL DEFAULT 'active',
      started_at TEXT NOT NULL,
      expected_days INTEGER NOT NULL DEFAULT 365,
      is_frozen INTEGER NOT NULL DEFAULT 0,
      frozen_at TEXT,
      unfrozen_at TEXT,
      accumulated_frozen_days INTEGER NOT NULL DEFAULT 0,
      frozen_reason TEXT,
      frozen_semesters INTEGER NOT NULL DEFAULT 0,
      forms_completed TEXT NOT NULL DEFAULT '[]',
      revision_checklist TEXT NOT NULL DEFAULT '[]',
      match_recommendations_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 4. thesis_versions
    CREATE TABLE IF NOT EXISTS thesis_versions (
      id TEXT PRIMARY KEY NOT NULL,
      thesis_id TEXT NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL,
      file_name TEXT NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      file_url TEXT NOT NULL,
      storage_type TEXT NOT NULL,
      uploaded_at TEXT NOT NULL
    );

    -- 5. thesis_comments
    CREATE TABLE IF NOT EXISTS thesis_comments (
      id TEXT PRIMARY KEY NOT NULL,
      thesis_id TEXT NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
      version_id TEXT NOT NULL REFERENCES thesis_versions(id) ON DELETE CASCADE,
      author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      page_ref TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );

    -- 6. academic_forms (merges form10_reports + form19_availability)
    CREATE TABLE IF NOT EXISTS academic_forms (
      id TEXT PRIMARY KEY NOT NULL,
      form_type TEXT NOT NULL,
      thesis_id TEXT NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
      faculty_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      semester TEXT,
      decision TEXT,
      payload_json TEXT NOT NULL DEFAULT '{}',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 7. defenses (merges committees + committee_members + defense_sessions)
    CREATE TABLE IF NOT EXISTS defenses (
      id TEXT PRIMARY KEY NOT NULL,
      thesis_id TEXT NOT NULL REFERENCES theses(id) ON DELETE CASCADE,
      type TEXT NOT NULL DEFAULT 'defense',
      chair_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      supervisor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      internal_examiner_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      external_examiner_name TEXT NOT NULL,
      external_examiner_university TEXT NOT NULL,
      external_examiner_national_id TEXT,
      external_examiner_token TEXT NOT NULL UNIQUE,
      external_examiner_status TEXT NOT NULL DEFAULT 'pending',
      external_examiner_preferred_date TEXT,
      external_examiner_notes TEXT,
      form17_status TEXT NOT NULL DEFAULT 'draft',
      committee_status TEXT NOT NULL DEFAULT 'active',
      session_status TEXT,
      room_id TEXT,
      date TEXT,
      start_time TEXT,
      end_time TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 8. notifications
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY NOT NULL,
      target_roles TEXT NOT NULL DEFAULT '[]',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- 9. system_ops (merges rooms + system_settings + audit_logs + async_jobs)
    CREATE TABLE IF NOT EXISTS system_ops (
      id TEXT PRIMARY KEY NOT NULL,
      record_type TEXT NOT NULL,
      ref_key TEXT,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      entity_type TEXT,
      entity_id TEXT,
      status TEXT,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- ========================================================================
    -- 8 MANDATORY PARTIAL UNIQUE INVARIANTS (SQLite Engine Level)
    -- ========================================================================
    CREATE UNIQUE INDEX IF NOT EXISTS uq_theses_one_active_per_student
      ON theses(student_id) WHERE status IN ('active', 'frozen');
    CREATE UNIQUE INDEX IF NOT EXISTS uq_versions_thesis_num
      ON thesis_versions(thesis_id, version_number);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_forms_form10_semester
      ON academic_forms(thesis_id, semester) WHERE form_type = 'form10';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_forms_form19_faculty
      ON academic_forms(thesis_id, faculty_id) WHERE form_type = 'form19';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_defenses_active_committee
      ON defenses(thesis_id) WHERE committee_status = 'active';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_defenses_confirmed_session
      ON defenses(thesis_id) WHERE session_status = 'confirmed';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_defenses_room_timeslot
      ON defenses(room_id, date, start_time) WHERE session_status = 'confirmed' AND room_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS uq_ops_record_ref_key
      ON system_ops(record_type, ref_key) WHERE record_type IN ('room', 'setting') AND ref_key IS NOT NULL;

    -- ========================================================================
    -- 18 MANDATORY B-TREE PERFORMANCE INDEXES (R15)
    -- ========================================================================
    CREATE INDEX IF NOT EXISTS idx_users_role_active_created
      ON users(role, is_active, created_at DESC, full_name ASC);
    CREATE INDEX IF NOT EXISTS idx_auth_tokens_cover
      ON auth_tokens(token_hash, token_type, revoked_at, expires_at, user_id);
    CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_type
      ON auth_tokens(user_id, token_type);
    CREATE INDEX IF NOT EXISTS idx_auth_tokens_thesis_type
      ON auth_tokens(thesis_id, token_type);
    CREATE INDEX IF NOT EXISTS idx_auth_tokens_type_expires
      ON auth_tokens(token_type, expires_at ASC);
    CREATE INDEX IF NOT EXISTS idx_theses_student_id
      ON theses(student_id);
    CREATE INDEX IF NOT EXISTS idx_theses_primary_supervisor_status
      ON theses(primary_supervisor_id, status);
    CREATE INDEX IF NOT EXISTS idx_theses_status_stage
      ON theses(status, stage);
    CREATE INDEX IF NOT EXISTS idx_theses_created_id
      ON theses(created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_comments_thesis_version_created
      ON thesis_comments(thesis_id, version_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_forms_thesis_type_created
      ON academic_forms(thesis_id, form_type, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_forms_faculty_type
      ON academic_forms(faculty_id, form_type);
    CREATE INDEX IF NOT EXISTS idx_defenses_thesis_status
      ON defenses(thesis_id, committee_status, session_status);
    CREATE INDEX IF NOT EXISTS idx_defenses_schedule
      ON defenses(session_status, date ASC, start_time ASC);
    CREATE INDEX IF NOT EXISTS idx_defenses_chair
      ON defenses(chair_id, committee_status);
    CREATE INDEX IF NOT EXISTS idx_notifications_read_created
      ON notifications(is_read, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_ops_type_created
      ON system_ops(record_type, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_ops_audit_entity
      ON system_ops(entity_type, entity_id, created_at DESC) WHERE record_type = 'audit';
  `);
}

export function createDatabase(dbPath: string = DEFAULT_DB_PATH): DatabaseBundle {
  const normalized = dbPath.startsWith('file:') ? dbPath.slice(5) : dbPath;
  if (normalized !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(normalized)), { recursive: true });
  }
  const sqlite = new Database(normalized, { create: true });
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec('PRAGMA busy_timeout = 5000;');
  sqlite.exec('PRAGMA temp_store = MEMORY;');
  sqlite.exec('PRAGMA cache_size = -64000;');
  if (normalized !== ':memory:') {
    sqlite.exec('PRAGMA journal_mode = WAL;');
    sqlite.exec('PRAGMA synchronous = NORMAL;');
  }
  const db = drizzle(sqlite, { schema });
  return { sqlite, db, dbPath: normalized };
}

let singletonBundle: DatabaseBundle | null = null;

export function getDefaultDatabase(): DatabaseBundle {
  if (!singletonBundle) {
    singletonBundle = createDatabase(DEFAULT_DB_PATH);
    applySchemaDdl(singletonBundle.sqlite);
  }
  return singletonBundle;
}
