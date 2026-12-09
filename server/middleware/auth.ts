import { and, eq, or } from 'drizzle-orm';
import type { FastifyRequest } from 'fastify';
import { parseCookieToken, type MasarAuth } from '../auth';
import type { MasarDb } from '../db';
import { defenses, theses } from '../db/schema';
import { MasarHttpError } from '../lib/errors';

export type UserRole = 'coordinator' | 'faculty' | 'student';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  academicDegree: string;
  department: string;
  whatsapp: string;
  fontSizeScale: '100' | '112.5' | '125';
  sessionId?: string;
}

export function extractRequestToken(request: FastifyRequest): string | null {
  const authHeader = request.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieRaw = request.headers.cookie;
  return parseCookieToken(typeof cookieRaw === 'string' ? cookieRaw : undefined);
}

export async function getSessionUser(
  auth: MasarAuth,
  _db: MasarDb,
  request: FastifyRequest
): Promise<AuthenticatedUser | null> {
  const rawToken = extractRequestToken(request);
  const verified = auth.verifySessionToken(rawToken);
  if (!verified) return null;

  const { user: row, sessionId } = verified;
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    role: row.role,
    academicDegree: row.academicDegree,
    department: row.department,
    whatsapp: row.whatsapp,
    fontSizeScale: row.fontSizeScale,
    sessionId,
  };
}

export async function requireAuth(
  auth: MasarAuth,
  db: MasarDb,
  request: FastifyRequest
): Promise<AuthenticatedUser> {
  const user = await getSessionUser(auth, db, request);
  if (!user) {
    throw new MasarHttpError(
      401,
      'UNAUTHORIZED',
      'يرجى تسجيل الدخول للوصول إلى هذا المورد الأكاديمي.'
    );
  }
  return user;
}

export async function requireRole(
  auth: MasarAuth,
  db: MasarDb,
  request: FastifyRequest,
  allowedRoles: readonly UserRole[]
): Promise<AuthenticatedUser> {
  const user = await requireAuth(auth, db, request);
  if (!allowedRoles.includes(user.role)) {
    throw new MasarHttpError(
      403,
      'FORBIDDEN_ROLE',
      'عذراً، لا تملك الصلاحية الأكاديمية المطلوبة لتنفيذ هذا الإجراء.'
    );
  }
  return user;
}

export function assertSelfOrCoordinator(
  actor: AuthenticatedUser,
  targetUserId: string
): void {
  if (actor.role === 'coordinator') return;
  if (actor.id !== targetUserId) {
    throw new MasarHttpError(
      403,
      'FORBIDDEN_OWNER',
      'عذراً، لا تملك صلاحية الوصول إلى بيانات مستخدم آخر.'
    );
  }
}

export type ThesisAccessMode = 'read' | 'upload_version' | 'comment' | 'supervise';

export function assertThesisAccess(
  actor: AuthenticatedUser,
  thesisId: string,
  db: MasarDb,
  mode: ThesisAccessMode
): typeof theses.$inferSelect {
  const thesisRow = db.select().from(theses).where(eq(theses.id, thesisId)).get();
  if (!thesisRow) {
    throw new MasarHttpError(404, 'THESIS_NOT_FOUND', 'لم يتم العثور على الرسالة العلمية.');
  }

  if (actor.role === 'coordinator') {
    return thesisRow;
  }

  if (mode === 'supervise') {
    if (actor.role === 'faculty' && thesisRow.primarySupervisorId === actor.id) {
      return thesisRow;
    }
    throw new MasarHttpError(
      403,
      'FORBIDDEN_SUPERVISOR',
      'عذراً، يقتصر هذا الإجراء على المشرف العلمي المعيّن على الرسالة أو منسق القسم.'
    );
  }

  if (actor.role === 'student' && thesisRow.studentId === actor.id) {
    return thesisRow;
  }

  if (actor.role === 'faculty' && thesisRow.primarySupervisorId === actor.id) {
    return thesisRow;
  }

  if (mode === 'read' && actor.role === 'faculty') {
    const isCommitteeMember = db
      .select({ id: defenses.id })
      .from(defenses)
      .where(
        and(
          eq(defenses.thesisId, thesisId),
          eq(defenses.committeeStatus, 'active'),
          or(
            eq(defenses.chairId, actor.id),
            eq(defenses.internalExaminerId, actor.id),
            eq(defenses.supervisorId, actor.id)
          )
        )
      )
      .get();
    if (isCommitteeMember) {
      return thesisRow;
    }
  }

  throw new MasarHttpError(
    403,
    'FORBIDDEN_THESIS_ACCESS',
    'عذراً، لا تملك صلاحية الوصول إلى هذه الرسالة العلمية.'
  );
}

export function getFacultyThesisRoleMap(
  db: MasarDb,
  facultyId: string
): Map<string, 'supervisor' | 'committee_member'> {
  const roleMap = new Map<string, 'supervisor' | 'committee_member'>();
  const committeeTheses = db
    .select({ thesisId: defenses.thesisId })
    .from(defenses)
    .where(
      and(
        eq(defenses.committeeStatus, 'active'),
        or(
          eq(defenses.chairId, facultyId),
          eq(defenses.internalExaminerId, facultyId),
          eq(defenses.supervisorId, facultyId)
        )
      )
    )
    .all();
  for (const c of committeeTheses) {
    roleMap.set(c.thesisId, 'committee_member');
  }

  const supervised = db
    .select({ id: theses.id })
    .from(theses)
    .where(or(eq(theses.primarySupervisorId, facultyId), eq(theses.coSupervisorId, facultyId)))
    .all();
  for (const r of supervised) {
    roleMap.set(r.id, 'supervisor');
  }

  return roleMap;
}

export function getFacultyAccessibleThesisIds(db: MasarDb, facultyId: string): Set<string> {
  return new Set(getFacultyThesisRoleMap(db, facultyId).keys());
}

export function getFacultyAccessibleStudentIds(db: MasarDb, facultyId: string): Set<string> {
  const thesisIds = getFacultyAccessibleThesisIds(db, facultyId);
  if (thesisIds.size === 0) return new Set();
  const studentIds = new Set<string>();
  const rows = db
    .select({ id: theses.id, studentId: theses.studentId })
    .from(theses)
    .all();
  for (const r of rows) {
    if (thesisIds.has(r.id)) studentIds.add(r.studentId);
  }
  return studentIds;
}
