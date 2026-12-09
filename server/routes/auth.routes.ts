import { eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  changePasswordInputSchema,
  loginInputSchema,
  resetPasswordInputSchema,
} from '../../src/domain/validation';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  signMasarJwt,
  type MasarAuth,
} from '../auth';
import type { MasarDb } from '../db';
import { users } from '../db/schema';
import { MasarHttpError, parseBodyOrThrow } from '../lib/errors';
import { extractRequestToken, requireAuth } from '../middleware/auth';
import { recordAuditLog } from '../services/dto.service';

interface RateBucket {
  timestamps: number[];
}

export function registerAuthRoutes(
  app: FastifyInstance,
  db: MasarDb,
  auth: MasarAuth
): void {
  const rateBuckets = new Map<string, RateBucket>();

  function enforceRateLimit(
    key: string,
    maxRequests: number,
    windowMs: number,
    reply: FastifyReply
  ): void {
    const now = Date.now();
    const bucket = rateBuckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);
    if (bucket.timestamps.length >= maxRequests) {
      const oldest = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      reply.header('Retry-After', String(retryAfterSec));
      throw new MasarHttpError(
        429,
        'TOO_MANY_REQUESTS',
        `تم تجاوز الحد الأقصى لمحاولات الوصول المسموح بها. يرجى الانتظار ${retryAfterSec} ثانية والمحاولة مجدداً.`
      );
    }
    bucket.timestamps.push(now);
    rateBuckets.set(key, bucket);
  }

  function getClientKey(request: FastifyRequest, prefix: string, email?: string): string {
    const ip = request.ip || '127.0.0.1';
    const normalizedEmail = email ? email.trim().toLowerCase() : '';
    return normalizedEmail ? `${prefix}:${ip}:${normalizedEmail}` : `${prefix}:${ip}`;
  }

  // 1. POST /api/auth/login — Rate-limited, checks isActive BEFORE creating session/cookie
  app.post('/api/auth/login', async (request, reply) => {
    const body = parseBodyOrThrow(loginInputSchema, request.body);
    const loginRateKey = getClientKey(request, 'login', body.email);
    enforceRateLimit(loginRateKey, 10, 15 * 60 * 1000, reply);

    const userRow = db
      .select()
      .from(users)
      .where(eq(users.email, body.email.toLowerCase()))
      .get();

    if (!userRow) {
      throw new MasarHttpError(
        401,
        'INVALID_CREDENTIALS',
        'البريد الإلكتروني الجامعي أو كلمة المرور غير صحيحة.'
      );
    }

    const validPassword =
      userRow.passwordHash.length > 0 &&
      (await Bun.password.verify(body.password, userRow.passwordHash));
    if (!validPassword) {
      throw new MasarHttpError(
        401,
        'INVALID_CREDENTIALS',
        'البريد الإلكتروني الجامعي أو كلمة المرور غير صحيحة.'
      );
    }

    // R17: Check isActive BEFORE creating any session row or Set-Cookie header
    if (!userRow.isActive) {
      throw new MasarHttpError(
        403,
        'ACCOUNT_DEACTIVATED',
        'تم تعطيل هذا الحساب الأكاديمي مؤقتاً من قبل منسق الدراسات العليا.'
      );
    }

    const { rawToken } = auth.createSession(userRow.id, {
      ipAddress: request.ip,
      userAgent: typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null,
    });
    rateBuckets.delete(loginRateKey);

    const forwardedProto = request.headers['x-forwarded-proto'];
    const isSecureRequest =
      request.protocol === 'https' ||
      (typeof forwardedProto === 'string' && forwardedProto.split(',')[0]?.trim() === 'https');
    reply.header('set-cookie', buildSessionCookie(rawToken, undefined, isSecureRequest));

    recordAuditLog(db, {
      actorId: userRow.id,
      actorName: userRow.fullName,
      actorRole: userRow.role,
      action: 'USER_LOGIN',
      entityType: 'user',
      entityId: userRow.id,
      details: `تسجيل دخول ناجح للحساب ${userRow.email}.`,
    });

    return reply.status(200).send({
      token: rawToken,
      user: {
        id: userRow.id,
        email: userRow.email,
        fullName: userRow.fullName,
        role: userRow.role,
        academicDegree: userRow.academicDegree,
        department: userRow.department,
        whatsapp: userRow.whatsapp,
        fontSizeScale: userRow.fontSizeScale,
      },
    });
  });

  // 2. POST /api/auth/logout — Revokes session in auth_tokens & clears cookie
  app.post('/api/auth/logout', async (request, reply) => {
    const rawToken = extractRequestToken(request);
    auth.revokeSessionToken(rawToken);
    reply.header('set-cookie', buildClearSessionCookie());
    return reply.status(200).send({ success: true });
  });

  // 3. GET /api/auth/me — Current authenticated user
  app.get('/api/auth/me', async (request, reply) => {
    const user = await requireAuth(auth, db, request);
    return reply.status(200).send({ user });
  });

  // 4. GET /api/auth/token — Issues signed HS256 JWT for authenticated session
  app.get('/api/auth/token', async (request, reply) => {
    const user = await requireAuth(auth, db, request);
    const jwt = signMasarJwt({
      sub: user.id,
      role: user.role,
      jti: user.sessionId ?? crypto.randomUUID(),
    });
    return reply.status(200).send({ token: jwt });
  });

  // 5. POST /api/auth/reset-password — Rate-limited (5 / 15 min)
  app.post('/api/auth/reset-password', async (request, reply) => {
    enforceRateLimit(getClientKey(request, 'reset'), 5, 15 * 60 * 1000, reply);
    const body = parseBodyOrThrow(resetPasswordInputSchema, request.body);
    const matchedUser = db
      .select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.email, body.email.trim().toLowerCase()))
      .get();
    recordAuditLog(db, {
      actorId: matchedUser?.id ?? null,
      actorName: matchedUser?.name ?? body.email,
      actorRole: (matchedUser?.role as 'coordinator' | 'faculty' | 'student') ?? 'guest',
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'auth',
      entityId: body.email,
      details: `طلب استعادة كلمة المرور للبريد ${body.email}.`,
    });
    return reply.status(200).send({
      success: true,
      email: body.email,
      message: 'تم إرسال رابط استعادة كلمة المرور إلى البريد الجامعي المسجل.',
    });
  });

  // 6. POST /api/auth/change-password
  app.post('/api/auth/change-password', async (request, reply) => {
    const actor = await requireAuth(auth, db, request);
    const body = parseBodyOrThrow(changePasswordInputSchema, request.body);
    const targetUserId = body.userId ?? actor.id;

    if (targetUserId !== actor.id && actor.role !== 'coordinator') {
      throw new MasarHttpError(
        403,
        'FORBIDDEN',
        'لا يمكنك تغيير كلمة مرور حساب مستخدم آخر.'
      );
    }

    const userRow = db.select().from(users).where(eq(users.id, targetUserId)).get();
    if (!userRow) {
      throw new MasarHttpError(404, 'USER_NOT_FOUND', 'لم يتم العثور على الحساب المطلوب.');
    }

    const validCurrent = await Bun.password.verify(body.currentPassword, userRow.passwordHash);
    if (!validCurrent) {
      throw new MasarHttpError(
        400,
        'INVALID_CURRENT_PASSWORD',
        'كلمة المرور الحالية غير صحيحة.',
        { currentPassword: 'كلمة المرور الحالية غير صحيحة.' }
      );
    }

    const newHash = await Bun.password.hash(body.newPassword);
    const now = new Date();

    db.update(users)
      .set({ passwordHash: newHash, updatedAt: now })
      .where(eq(users.id, targetUserId))
      .run();

    recordAuditLog(db, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'user',
      entityId: targetUserId,
      details: `تحديث كلمة المرور بنجاح للحساب ${userRow.email}.`,
    });

    return reply.status(200).send({
      success: true,
      updatedAt: now.toISOString(),
    });
  });

  // 7. Block public self-signup routes
  app.all('/api/auth/sign-up*', async () => {
    throw new MasarHttpError(
      403,
      'SIGNUP_DISABLED',
      'التسجيل الذاتي معطّل في منصة مسار؛ يتم إنشاء الحسابات عبر منسق الدراسات العليا فقط.'
    );
  });
}
