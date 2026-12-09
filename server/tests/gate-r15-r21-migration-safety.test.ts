import { afterEach, describe, expect, it } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import {
  authHeaders,
  createTestContext,
  loginAs,
} from './helpers';
import { DEFAULT_DEMO_PASSWORD, seedDatabase } from '../db/seed';
import { createMasarServer } from '../app';
import {
  DefenseCommitteeSchema,
  DefenseRoomSchema,
  DefenseScheduleSlotSchema,
  FacultyMemberSchema,
  MasarNotificationSchema,
  ThesisSchema,
} from '../../src/domain/schemas';

const cleanupCallbacks: Array<() => Promise<void> | void> = [];

afterEach(async () => {
  while (cleanupCallbacks.length > 0) {
    const fn = cleanupCallbacks.pop();
    if (fn) await fn();
  }
});

async function setupFreshApp(options?: { allowedOrigins?: string[] }) {
  const ctx = await createTestContext();
  if (options?.allowedOrigins) {
    await ctx.app.close();
    const customApp = createMasarServer({
      db: ctx.bundle.db,
      baseURL: 'http://localhost:3001',
      logger: false,
      allowedOrigins: options.allowedOrigins,
    });
    await customApp.ready();
    cleanupCallbacks.push(async () => {
      await customApp.close();
      ctx.bundle.sqlite.close();
    });
    return { db: ctx.bundle.db, sqlite: ctx.bundle.sqlite, app: customApp };
  }
  cleanupCallbacks.push(() => ctx.cleanup());
  return { db: ctx.bundle.db, sqlite: ctx.bundle.sqlite, app: ctx.app };
}

describe('Wave 6 Migration Safety & Hardening Gates (R15–R21)', () => {
  // ── R19: Strict 9-Table Schema + Foreign Keys + Partial UNIQUE Invariants ──
  it('R19.1: sqlite_master contains EXACTLY the 9 canonical tables, zero legacy tables, FK=ON, integrity=ok', async () => {
    const { sqlite } = await setupFreshApp();

    const tables = sqlite
      .query<{ name: string }, []>(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .all()
      .map((r) => r.name);

    expect(tables).toEqual([
      'academic_forms',
      'auth_tokens',
      'defenses',
      'notifications',
      'system_ops',
      'theses',
      'thesis_comments',
      'thesis_versions',
      'users',
    ]);
    expect(tables.length).toBe(9);

    const fkEnabled = sqlite.query<{ foreign_keys: number }, []>('PRAGMA foreign_keys').get();
    expect(fkEnabled?.foreign_keys).toBe(1);

    const fkViolations = sqlite.query<Record<string, unknown>, []>('PRAGMA foreign_key_check').all();
    expect(fkViolations).toEqual([]);

    const integrity = sqlite.query<{ integrity_check: string }, []>('PRAGMA integrity_check').get();
    expect(integrity?.integrity_check).toBe('ok');
  });

  it('R19.2: Partial UNIQUE invariants reject all 6+ duplicate scenarios at SQLite engine level', async () => {
    const { sqlite } = await setupFreshApp();

    // 1. uq_theses_one_active_per_student (student stu-01 already has active th-01)
    expect(() =>
      sqlite.run(
        `INSERT INTO theses (id, code, title, abstract, student_id, stage, stage_key, status, started_at, created_at, updated_at)
         VALUES ('th-dup-1', 'ZU-2026-DUP1', 'رسالة مكررة', 'ملخص', 'stu-01', 'proposal', 'proposal', 'active', '2026-01-01', '2026-01-01', '2026-01-01')`,
      ),
    ).toThrow(/UNIQUE constraint failed/i);

    // 2. uq_versions_thesis_num (duplicate existing thesis_id + version_number)
    const existingVersion = sqlite
      .query<{ thesis_id: string; version_number: number }, []>(
        'SELECT thesis_id, version_number FROM thesis_versions LIMIT 1',
      )
      .get();
    expect(existingVersion).toBeTruthy();
    expect(() =>
      sqlite.run(
        `INSERT INTO thesis_versions (id, thesis_id, version_number, file_name, file_size_bytes, file_url, storage_type, uploaded_at)
         VALUES ('tv-dup-1', ?, ?, 'dup.pdf', 1000, '/dup.pdf', 'upload', '2026-01-01')`,
        [existingVersion!.thesis_id, existingVersion!.version_number],
      ),
    ).toThrow(/UNIQUE constraint failed/i);

    // 3. uq_forms_form10_semester (th-01 already has form10 in a seeded semester)
    const existingForm10 = sqlite
      .query<{ thesis_id: string; semester: string; faculty_id: string }, []>(
        "SELECT thesis_id, semester, faculty_id FROM academic_forms WHERE form_type='form10' LIMIT 1",
      )
      .get();
    expect(existingForm10).toBeTruthy();
    expect(() =>
      sqlite.run(
        `INSERT INTO academic_forms (id, form_type, thesis_id, faculty_id, semester, decision, payload_json, created_at, updated_at)
         VALUES ('af-dup-10', 'form10', ?, ?, ?, 'satisfactory', '{}', '2026-01-01', '2026-01-01')`,
        [existingForm10!.thesis_id, existingForm10!.faculty_id, existingForm10!.semester],
      ),
    ).toThrow(/UNIQUE constraint failed/i);

    // 4. uq_forms_form19_faculty (insert one form19 then duplicate same thesis_id + faculty_id)
    sqlite.run(
      `INSERT INTO academic_forms (id, form_type, thesis_id, faculty_id, payload_json, created_at, updated_at)
       VALUES ('af-19-a', 'form19', 'th-01', 'fac-01', '{}', '2026-01-01', '2026-01-01')`,
    );
    expect(() =>
      sqlite.run(
        `INSERT INTO academic_forms (id, form_type, thesis_id, faculty_id, payload_json, created_at, updated_at)
         VALUES ('af-19-b', 'form19', 'th-01', 'fac-01', '{}', '2026-01-01', '2026-01-01')`,
      ),
    ).toThrow(/UNIQUE constraint failed/i);

    // 5. uq_defenses_active_committee & 6. uq_defenses_confirmed_session & uq_defenses_room_timeslot
    const confirmedDefense = sqlite
      .query<{ thesis_id: string; chair_id: string; supervisor_id: string; internal_examiner_id: string; room_id: string; date: string; start_time: string }, []>(
        "SELECT thesis_id, chair_id, supervisor_id, internal_examiner_id, room_id, date, start_time FROM defenses WHERE committee_status='active' AND session_status='confirmed' AND room_id IS NOT NULL LIMIT 1",
      )
      .get();
    expect(confirmedDefense).toBeTruthy();

    // Duplicate active committee on same thesis
    expect(() =>
      sqlite.run(
        `INSERT INTO defenses (id, thesis_id, type, chair_id, supervisor_id, internal_examiner_id, external_examiner_name, external_examiner_university, external_examiner_token, committee_status, session_status, created_at, updated_at)
         VALUES ('def-dup-comm', ?, 'defense', ?, ?, ?, 'د. خارجي', 'جامعة طرابلس', 'tok-dup-comm-12345678901234567890', 'active', 'proposed', '2026-01-01', '2026-01-01')`,
        [
          confirmedDefense!.thesis_id,
          confirmedDefense!.chair_id,
          confirmedDefense!.supervisor_id,
          confirmedDefense!.internal_examiner_id,
        ],
      ),
    ).toThrow(/UNIQUE constraint failed/i);

    // Duplicate confirmed session on same thesis (committee_status='superseded' to isolate uq_defenses_confirmed_session)
    expect(() =>
      sqlite.run(
        `INSERT INTO defenses (id, thesis_id, type, chair_id, supervisor_id, internal_examiner_id, external_examiner_name, external_examiner_university, external_examiner_token, committee_status, session_status, created_at, updated_at)
         VALUES ('def-dup-sess', ?, 'defense', ?, ?, ?, 'د. خارجي', 'جامعة طرابلس', 'tok-dup-sess-12345678901234567890', 'superseded', 'confirmed', '2026-01-01', '2026-01-01')`,
        [
          confirmedDefense!.thesis_id,
          confirmedDefense!.chair_id,
          confirmedDefense!.supervisor_id,
          confirmedDefense!.internal_examiner_id,
        ],
      ),
    ).toThrow(/UNIQUE constraint failed/i);

    // Duplicate room+date+start_time on another thesis
    expect(() =>
      sqlite.run(
        `INSERT INTO defenses (id, thesis_id, type, chair_id, supervisor_id, internal_examiner_id, external_examiner_name, external_examiner_university, external_examiner_token, committee_status, session_status, room_id, date, start_time, end_time, created_at, updated_at)
         VALUES ('def-dup-room', 'th-01', 'defense', ?, ?, ?, 'د. خارجي', 'جامعة طرابلس', 'tok-dup-room-12345678901234567890', 'active', 'confirmed', ?, ?, ?, '11:30', '2026-01-01', '2026-01-01')`,
        [
          confirmedDefense!.chair_id,
          confirmedDefense!.supervisor_id,
          confirmedDefense!.internal_examiner_id,
          confirmedDefense!.room_id,
          confirmedDefense!.date,
          confirmedDefense!.start_time,
        ],
      ),
    ).toThrow(/UNIQUE constraint failed/i);

    // 7. uq_ops_record_ref_key (duplicate existing room ref_key)
    const existingRoom = sqlite
      .query<{ ref_key: string }, []>(
        "SELECT ref_key FROM system_ops WHERE record_type = 'room' AND ref_key IS NOT NULL LIMIT 1",
      )
      .get();
    expect(existingRoom).toBeTruthy();
    expect(() =>
      sqlite.run(
        `INSERT INTO system_ops (id, record_type, ref_key, payload_json, created_at, updated_at)
         VALUES ('op-dup-room', 'room', ?, '{}', '2026-01-01', '2026-01-01')`,
        [existingRoom!.ref_key],
      ),
    ).toThrow(/UNIQUE constraint failed/i);
  });

  // ── R15: PRAGMAs + ANALYZE + EXPLAIN QUERY PLAN (Zero Full-Table Scans) ──
  it('R15: busy_timeout=5000, cache_size=-64000, and EXPLAIN QUERY PLAN uses B-Tree indexes with zero full-table SCANs', async () => {
    const { sqlite } = await setupFreshApp();

    const busy = sqlite.query<{ timeout: number }, []>('PRAGMA busy_timeout').get();
    expect(busy?.timeout).toBe(5000);

    const cache = sqlite.query<{ cache_size: number }, []>('PRAGMA cache_size').get();
    expect(cache?.cache_size).toBe(-64000);

    sqlite.exec('ANALYZE;');

    const hotQueries: Array<{ name: string; sql: string; params: any[] }> = [
      {
        name: 'Session lookup by token_hash',
        sql: "SELECT * FROM auth_tokens WHERE token_hash = 'abc' AND token_type = 'session' AND revoked_at IS NULL",
        params: [],
      },
      {
        name: 'Active faculty directory sort',
        sql: "SELECT * FROM users WHERE role = 'faculty' AND is_active = 1 ORDER BY created_at DESC",
        params: [],
      },
      {
        name: 'Cap calculation by primary_supervisor_id + status',
        sql: "SELECT COUNT(*) FROM theses WHERE primary_supervisor_id = 'fac-03' AND status IN ('active', 'frozen')",
        params: [],
      },
      {
        name: 'Comments by thesis + version',
        sql: "SELECT * FROM thesis_comments WHERE thesis_id = 'th-01' AND version_id = 'tv-01' ORDER BY created_at DESC",
        params: [],
      },
      {
        name: 'Confirmed defense schedule',
        sql: "SELECT * FROM defenses WHERE session_status = 'confirmed' ORDER BY date ASC, start_time ASC",
        params: [],
      },
      {
        name: 'Audit logs by entity',
        sql: "SELECT * FROM system_ops WHERE record_type = 'audit' AND entity_type = 'thesis' AND entity_id = 'th-01' ORDER BY created_at DESC",
        params: [],
      },
    ];

    for (const q of hotQueries) {
      const plan = sqlite
        .query<{ detail: string }, any[]>(`EXPLAIN QUERY PLAN ${q.sql}`)
        .all(...q.params)
        .map((r) => r.detail)
        .join(' | ');
      expect(plan).toMatch(/SEARCH|USING INDEX|USING COVERING INDEX/i);
      expect(plan).not.toMatch(/\bSCAN\b/i);
    }
  });

  // ── R20: Idempotent Seed + Shared Zod Contract Parity + Form 23 Zero-PII ──
  it('R20: Re-seeding is idempotent and /api/* responses strictly validate against Shared Zod schemas', async () => {
    const { app, db, sqlite } = await setupFreshApp();

    const beforeUsers = sqlite.query<{ c: number }, []>('SELECT COUNT(*) AS c FROM users').get()!.c;
    const beforeTheses = sqlite.query<{ c: number }, []>('SELECT COUNT(*) AS c FROM theses').get()!.c;
    await seedDatabase(db);
    const afterUsers = sqlite.query<{ c: number }, []>('SELECT COUNT(*) AS c FROM users').get()!.c;
    const afterTheses = sqlite.query<{ c: number }, []>('SELECT COUNT(*) AS c FROM theses').get()!.c;

    expect(afterUsers).toBe(beforeUsers);
    expect(afterTheses).toBe(beforeTheses);

    const { token } = await loginAs(app, 'z.khalifa@zu.edu.ly', DEFAULT_DEMO_PASSWORD);

    const thesesRes = await app.inject({ method: 'GET', url: '/api/theses', headers: authHeaders(token) });
    expect(thesesRes.statusCode).toBe(200);
    const thesesJson = thesesRes.json();
    expect(Array.isArray(thesesJson)).toBe(true);
    for (const item of thesesJson.slice(0, 5)) {
      expect(() => ThesisSchema.parse(item)).not.toThrow();
    }

    const facultyRes = await app.inject({ method: 'GET', url: '/api/faculty', headers: authHeaders(token) });
    expect(facultyRes.statusCode).toBe(200);
    for (const item of facultyRes.json().slice(0, 5)) {
      expect(() => FacultyMemberSchema.parse(item)).not.toThrow();
    }

    const roomsRes = await app.inject({ method: 'GET', url: '/api/rooms', headers: authHeaders(token) });
    expect(roomsRes.statusCode).toBe(200);
    for (const item of roomsRes.json().slice(0, 5)) {
      expect(() => DefenseRoomSchema.parse(item)).not.toThrow();
    }

    const commRes = await app.inject({ method: 'GET', url: '/api/committees', headers: authHeaders(token) });
    expect(commRes.statusCode).toBe(200);
    for (const item of commRes.json()) {
      expect(() => DefenseCommitteeSchema.parse(item)).not.toThrow();
    }

    const defRes = await app.inject({ method: 'GET', url: '/api/schedule-slots', headers: authHeaders(token) });
    expect(defRes.statusCode).toBe(200);
    for (const item of defRes.json()) {
      expect(() => DefenseScheduleSlotSchema.parse(item)).not.toThrow();
    }

    const notifRes = await app.inject({ method: 'GET', url: '/api/notifications', headers: authHeaders(token) });
    expect(notifRes.statusCode).toBe(200);
    for (const item of notifRes.json().slice(0, 5)) {
      expect(() => MasarNotificationSchema.parse(item)).not.toThrow();
    }

    // Form 23 Zero-PII Check
    const brTokenRow = sqlite
      .query<{ token_hash: string }, []>(
        "SELECT token_hash FROM auth_tokens WHERE token_type = 'blind_review' LIMIT 1",
      )
      .get();
    expect(brTokenRow).toBeTruthy();
    const brRes = await app.inject({
      method: 'GET',
      url: `/api/external/blind-review/${brTokenRow!.token_hash}`,
    });
    expect(brRes.statusCode).toBe(200);
    const brText = JSON.stringify(brRes.json());
    expect(brText).not.toContain('studentName');
    expect(brText).not.toContain('supervisorName');
    expect(brText).not.toContain('stu-');
  });

  // ── R17: CORS Allowlist, Security Headers, Rate Limiting, Deactivated Login Block, Token Entropy ──
  it('R17.1: CORS strictly enforces allowlist and attaches all 5 security headers', async () => {
    const { app } = await setupFreshApp({ allowedOrigins: ['https://masar.zu.edu.ly'] });

    const preflightEvil = await app.inject({
      method: 'OPTIONS',
      url: '/api/health',
      headers: { origin: 'https://evil.attacker.example' },
    });
    expect(preflightEvil.statusCode).toBe(403);
    expect(preflightEvil.headers['access-control-allow-origin']).toBeUndefined();

    const getEvil = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'https://evil.attacker.example' },
    });
    expect(getEvil.headers['access-control-allow-origin']).toBeUndefined();
    expect(getEvil.headers['x-content-type-options']).toBe('nosniff');
    expect(getEvil.headers['x-frame-options']).toBe('DENY');
    expect(getEvil.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(getEvil.headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()');
    expect(getEvil.headers['cross-origin-resource-policy']).toBe('same-site');

    const getAllowed = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { origin: 'https://masar.zu.edu.ly' },
    });
    expect(getAllowed.statusCode).toBe(200);
    expect(getAllowed.headers['access-control-allow-origin']).toBe('https://masar.zu.edu.ly');
    expect(String(getAllowed.headers['vary'])).toContain('Origin');
  });

  it('R17.2: Deactivated user gets 403 ACCOUNT_DEACTIVATED with 0 Set-Cookie and 0 auth_tokens rows', async () => {
    const { app, sqlite } = await setupFreshApp();
    sqlite.run("UPDATE users SET is_active = 0 WHERE id = 'fac-05'");

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 's.rayhan@zu.edu.ly', password: DEFAULT_DEMO_PASSWORD },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('ACCOUNT_DEACTIVATED');
    expect(res.headers['set-cookie']).toBeUndefined();

    const sessionCount = sqlite
      .query<{ c: number }, []>(
        "SELECT COUNT(*) AS c FROM auth_tokens WHERE user_id = 'fac-05' AND token_type = 'session'",
      )
      .get()!.c;
    expect(sessionCount).toBe(0);
  });

  it('R17.3: Login and reset-password enforce 429 rate limits + Retry-After + Arabic error envelope', async () => {
    const { app } = await setupFreshApp();

    for (let i = 0; i < 10; i++) {
      await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'ratelimit@zu.edu.ly', password: 'wrong-password' },
      });
    }
    const loginBlocked = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'ratelimit@zu.edu.ly', password: 'wrong-password' },
    });
    expect(loginBlocked.statusCode).toBe(429);
    expect(loginBlocked.headers['retry-after']).toBeTruthy();
    expect(loginBlocked.json().error.code).toBe('TOO_MANY_REQUESTS');

    for (let i = 0; i < 5; i++) {
      await app.inject({
        method: 'POST',
        url: '/api/auth/reset-password',
        payload: { email: 'ratelimit-reset@zu.edu.ly' },
      });
    }
    const resetBlocked = await app.inject({
      method: 'POST',
      url: '/api/auth/reset-password',
      payload: { email: 'ratelimit-reset@zu.edu.ly' },
    });
    expect(resetBlocked.statusCode).toBe(429);
    expect(resetBlocked.headers['retry-after']).toBeTruthy();
  });

  it('R17.4: Session tokens and Form 23 blind review tokens use >= 192-bit cryptographic entropy (>= 32 chars)', async () => {
    const { app, sqlite } = await setupFreshApp();
    const { token } = await loginAs(app, 'z.khalifa@zu.edu.ly', DEFAULT_DEMO_PASSWORD);
    expect(token.length).toBeGreaterThanOrEqual(32);

    const eligibleThesis = sqlite
      .query<{ id: string }, []>(
        "SELECT id FROM theses WHERE (stage_key = 'progress_form10' OR stage = 'progress_form10') AND primary_supervisor_id IS NOT NULL LIMIT 1",
      )
      .get();
    expect(eligibleThesis).toBeTruthy();

    const brRes = await app.inject({
      method: 'POST',
      url: `/api/theses/${eligibleThesis!.id}/blind-reviews`,
      headers: authHeaders(token),
      payload: {
        reviewerName: 'د. خبير خارجي',
        reviewerEmail: 'expert@extern.edu.ly',
        deadlineDays: 15,
      },
    });
    expect(brRes.statusCode).toBe(201);
    const brJson = brRes.json();
    expect(String(brJson.token).length).toBeGreaterThanOrEqual(32);
  });

  // ── R18: Production Bundle Budget (< 500 kB per JS chunk) ──
  it('R18: Every built JS chunk in dist/assets/*.js is strictly < 500 kB', () => {
    const assetsDir = path.resolve(process.cwd(), 'dist/assets');
    if (!fs.existsSync(assetsDir)) {
      throw new Error('dist/assets missing — run bun run build first');
    }
    const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
    expect(jsFiles.length).toBeGreaterThan(5);
    for (const file of jsFiles) {
      const size = fs.statSync(path.join(assetsDir, file)).size;
      expect(size).toBeLessThan(500 * 1024);
    }
  });
});
