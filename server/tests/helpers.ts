import type { FastifyInstance } from 'fastify';
import { createMasarServer } from '../app';
import { applySchemaDdl, createDatabase, type DatabaseBundle } from '../db';
import { DEFAULT_DEMO_PASSWORD, seedDatabase } from '../db/seed';

export interface TestContext {
  bundle: DatabaseBundle;
  app: FastifyInstance;
  cleanup: () => Promise<void>;
}

export async function createTestContext(): Promise<TestContext> {
  const bundle = createDatabase(':memory:');
  applySchemaDdl(bundle.sqlite);
  await seedDatabase(bundle.db);
  const app = createMasarServer({ db: bundle.db, baseURL: 'http://localhost:3001', logger: false });
  await app.ready();

  return {
    bundle,
    app,
    cleanup: async () => {
      await app.close();
      bundle.sqlite.close();
    },
  };
}

export async function loginAs(
  app: FastifyInstance,
  email: string,
  password: string = DEFAULT_DEMO_PASSWORD
): Promise<{ token: string; cookie: string }> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email, password },
  });

  if (res.statusCode !== 200) {
    throw new Error(`Failed to login as ${email}: ${res.statusCode} ${res.body}`);
  }

  const body = res.json<{ token: string }>();
  const rawSetCookie = res.headers['set-cookie'];
  const cookieHeader = Array.isArray(rawSetCookie)
    ? rawSetCookie.map((c) => c.split(';')[0]).join('; ')
    : typeof rawSetCookie === 'string'
      ? rawSetCookie.split(';')[0] ?? ''
      : '';

  return { token: body.token, cookie: cookieHeader };
}

export function authHeaders(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

export const ENGLISH_ZOD_PATTERNS = [
  /\bRequired\b/,
  /\bExpected\b/,
  /\bInvalid\b/,
  /String must contain/i,
  /Number must be/i,
  /Array must contain/i,
];

export function assertPureArabicError(body: {
  error?: { code?: string; message?: string; fieldErrors?: Record<string, string> };
}): void {
  if (!body.error || !body.error.message || body.error.message.trim().length === 0) {
    throw new Error(`Expected non-empty Arabic error envelope, got: ${JSON.stringify(body)}`);
  }
  const allTexts = [body.error.message, ...Object.values(body.error.fieldErrors ?? {})];
  for (const txt of allTexts) {
    if (!/[\u0600-\u06FF]/.test(txt)) {
      throw new Error(`Expected Arabic text in error message, got: "${txt}"`);
    }
    for (const pat of ENGLISH_ZOD_PATTERNS) {
      if (pat.test(txt)) {
        throw new Error(`Found English Zod default pattern ${pat} in: "${txt}"`);
      }
    }
  }
}
