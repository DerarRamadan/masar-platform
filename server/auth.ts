import { createHash, createHmac, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import type { MasarDb } from './db';
import { authTokens, users } from './db/schema';

export const SESSION_COOKIE_NAME = 'masar_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function generateSecureToken(): string {
  return randomBytes(24).toString('base64url'); // 192-bit entropy (32 chars)
}

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function getSigningSecret(): string {
  return (
    process.env.AUTH_SECRET ??
    process.env.BETTER_AUTH_SECRET ??
    'masar-zawia-university-production-secret-key-2026-zu-edu-ly'
  );
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

export function signMasarJwt(payload: {
  sub: string;
  role: string;
  jti: string;
  expiresInSeconds?: number;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = nowSec + (payload.expiresInSeconds ?? 7 * 24 * 60 * 60);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({
      sub: payload.sub,
      role: payload.role,
      jti: payload.jti,
      iss: 'masar.zu.edu.ly',
      aud: 'masar-platform',
      iat: nowSec,
      exp,
    })
  );
  const sig = createHmac('sha256', getSigningSecret())
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

export function buildSessionCookie(
  rawToken: string,
  maxAgeSeconds = 7 * 24 * 60 * 60,
  isSecureRequest = false
): string {
  const cookieSecureMode = (process.env.COOKIE_SECURE ?? '').toLowerCase();
  const isSecure =
    cookieSecureMode === 'true'
      ? true
      : cookieSecureMode === 'false'
        ? false
        : cookieSecureMode === 'auto'
          ? isSecureRequest
          : isSecureRequest || process.env.NODE_ENV === 'production';

  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function parseCookieToken(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === SESSION_COOKIE_NAME) {
      const val = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

export function createMasarAuth(db: MasarDb, baseURL = 'http://localhost:3010') {
  return {
    baseURL,

    createSession(
      userId: string,
      meta: { ipAddress?: string | null; userAgent?: string | null } = {}
    ): { rawToken: string; sessionId: string; expiresAt: string } {
      const rawToken = generateSecureToken();
      const tokenHash = hashToken(rawToken);
      const sessionId = `ses-${crypto.randomUUID().slice(0, 12)}`;
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

      db.insert(authTokens)
        .values({
          id: sessionId,
          tokenHash,
          tokenType: 'session',
          userId,
          thesisId: null,
          anonymousCode: null,
          anonymousAlias: null,
          status: 'active',
          payloadJson: JSON.stringify({
            jti: sessionId,
            ipAddress: meta.ipAddress ?? null,
            userAgent: meta.userAgent ?? null,
          }),
          expiresAt,
          revokedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        })
        .run();

      return { rawToken, sessionId, expiresAt };
    },

    verifySessionToken(rawToken: string | null | undefined) {
      if (!rawToken || rawToken.trim().length < 16) return null;
      const tokenHash = hashToken(rawToken.trim());
      const nowIso = new Date().toISOString();

      const tokRow = db
        .select({
          sessionId: authTokens.id,
          userId: authTokens.userId,
          expiresAt: authTokens.expiresAt,
        })
        .from(authTokens)
        .where(
          and(
            eq(authTokens.tokenHash, tokenHash),
            eq(authTokens.tokenType, 'session'),
            isNull(authTokens.revokedAt),
            gt(authTokens.expiresAt, nowIso)
          )
        )
        .get();

      if (!tokRow || !tokRow.userId) return null;

      const userRow = db
        .select()
        .from(users)
        .where(and(eq(users.id, tokRow.userId), eq(users.isActive, true)))
        .get();

      if (!userRow) return null;
      return { sessionId: tokRow.sessionId, user: userRow };
    },

    revokeSessionToken(rawToken: string | null | undefined): void {
      if (!rawToken) return;
      const tokenHash = hashToken(rawToken.trim());
      const nowIso = new Date().toISOString();
      db.update(authTokens)
        .set({ status: 'revoked', revokedAt: nowIso, updatedAt: nowIso })
        .where(and(eq(authTokens.tokenHash, tokenHash), eq(authTokens.tokenType, 'session')))
        .run();
    },

    revokeAllUserSessions(userId: string): void {
      const nowIso = new Date().toISOString();
      db.update(authTokens)
        .set({ status: 'revoked', revokedAt: nowIso, updatedAt: nowIso })
        .where(and(eq(authTokens.userId, userId), eq(authTokens.tokenType, 'session')))
        .run();
    },
  };
}

export type MasarAuth = ReturnType<typeof createMasarAuth>;
