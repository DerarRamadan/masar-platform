import Fastify, { type FastifyInstance } from 'fastify';
import { createMasarAuth } from './auth';
import type { MasarDb } from './db';
import { MasarHttpError } from './lib/errors';
import { registerAdminRoutes } from './routes/admin.routes';
import { registerAuthRoutes } from './routes/auth.routes';
import { registerCoordinatorRoutes } from './routes/coordinator.routes';
import { registerExternalRoutes } from './routes/external.routes';
import { registerFacultyRoutes } from './routes/faculty.routes';
import { registerProfileRoutes } from './routes/profile.routes';
import { registerSchedulingRoutes } from './routes/scheduling.routes';
import { registerThesesRoutes } from './routes/theses.routes';

export interface CreateMasarServerOptions {
  db: MasarDb;
  baseURL?: string;
  logger?: boolean;
  allowedOrigins?: string[];
}

const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3010',
  'http://127.0.0.1:3010',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
];

function buildAllowedOriginSet(explicit?: string[]): Set<string> {
  const fromEnv = (process.env.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const base = explicit ?? (process.env.NODE_ENV === 'production' ? fromEnv : [...DEFAULT_DEV_ORIGINS, ...fromEnv]);
  return new Set(base);
}

export function createMasarServer(options: CreateMasarServerOptions): FastifyInstance {
  const { db, baseURL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3010', logger = false } =
    options;

  const trustProxy =
    process.env.TRUST_PROXY === 'true' || process.env.NODE_ENV === 'production';
  const app = Fastify({ logger, trustProxy });
  const auth = createMasarAuth(db, baseURL);
  const allowedOrigins = buildAllowedOriginSet(options.allowedOrigins);

  // R17: Strict CORS allowlist (never reflect disallowed Origin)
  app.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin;
    reply.header('Vary', 'Origin');

    if (origin) {
      if (allowedOrigins.has(origin)) {
        reply.header('Access-Control-Allow-Origin', origin);
        reply.header('Access-Control-Allow-Credentials', 'true');
        reply.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        reply.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        if (request.method === 'OPTIONS') {
          return reply.status(204).send();
        }
      } else if (request.method === 'OPTIONS') {
        return reply.status(403).send({
          error: {
            code: 'CORS_ORIGIN_FORBIDDEN',
            message: 'المصدر (Origin) غير مصرح له بالوصول إلى واجهة برمجة التطبيقات.',
            fieldErrors: {},
          },
        });
      }
    } else if (request.method === 'OPTIONS') {
      return reply.status(204).send();
    }
  });

  // R17: Mandatory HTTP security headers on all responses
  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    reply.header('Cross-Origin-Resource-Policy', 'same-site');
    return payload;
  });

  // Health probe
  app.get('/api/health', async () => ({
    status: 'ok',
    service: 'masar-zawia-fastify-api',
    timestamp: new Date().toISOString(),
  }));

  // Register all modular route groups
  registerAuthRoutes(app, db, auth);
  registerProfileRoutes(app, db, auth);
  registerFacultyRoutes(app, db, auth);
  registerThesesRoutes(app, db, auth);
  registerExternalRoutes(app, db, auth);
  registerSchedulingRoutes(app, db, auth);
  registerAdminRoutes(app, db, auth);
  registerCoordinatorRoutes(app, db, auth);

  // Unified 100% Arabic error envelope handler
  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof MasarHttpError) {
      return reply.status(err.status).send(err.toEnvelope());
    }

    const errCode = (err as { code?: string }).code ?? '';
    const errMsg = err instanceof Error ? err.message : '';
    if (errCode === 'SQLITE_CONSTRAINT_UNIQUE' || errMsg.includes('UNIQUE constraint failed')) {
      if (errMsg.includes('theses.student_id')) {
        return reply.status(409).send(new MasarHttpError(409, 'ACTIVE_THESIS_ALREADY_EXISTS', 'لدى هذا الطالب رسالة ماجستير نشطة أو مجمدة بالفعل في النظام.').toEnvelope());
      }
      if (errMsg.includes('academic_forms')) {
        return reply.status(409).send(new MasarHttpError(409, 'FORM10_DUPLICATE_SEMESTER', 'تم تسجيل تقييم نموذج 10 لهذه الرسالة في نفس الفصل الدراسي مسبقاً.').toEnvelope());
      }
      if (errMsg.includes('defenses.thesis_id')) {
        return reply.status(409).send(new MasarHttpError(409, 'ACTIVE_COMMITTEE_EXISTS', 'توجد لجنة مناقشة نشطة مسجلة لهذه الرسالة بالفعل.').toEnvelope());
      }
      if (errMsg.includes('users.email')) {
        return reply.status(409).send(new MasarHttpError(409, 'EMAIL_ALREADY_IN_USE', 'البريد الإلكتروني الجامعي مستخدم بالفعل لحساب آخر.', { email: 'البريد الإلكتروني مستخدم بالفعل.' }).toEnvelope());
      }
      return reply.status(409).send(new MasarHttpError(409, 'CONFLICT', 'تعارض مع قيد تفرد البيانات في قاعدة البيانات.').toEnvelope());
    }

    const status =
      typeof (err as { statusCode?: unknown }).statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;

    if (status === 400) {
      return reply.status(400).send({
        error: {
          code: 'BAD_REQUEST',
          message: 'صيغة الطلب المرسل غير صالحة، يرجى مراجعة البيانات المدخلة.',
          fieldErrors: {},
        },
      });
    }

    return reply.status(status >= 400 ? status : 500).send({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'حدث خطأ داخلي في الخادم، يرجى المحاولة لاحقاً.',
        fieldErrors: {},
      },
    });
  });

  app.setNotFoundHandler((_request, reply) => {
    return reply.status(404).send({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'المسار المطلوب غير موجود في واجهة برمجة التطبيقات.',
        fieldErrors: {},
      },
    });
  });

  return app;
}
