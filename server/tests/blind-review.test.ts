import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { theses, users } from '../db/schema';
import { assertPureArabicError, createTestContext, type TestContext } from './helpers';

describe('3. Form 23 Blind Review Anonymity, Security & 30-Day Expiry', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestContext();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('strips studentName, studentId, studentEmail, and supervisorName completely from API response', async () => {
    const res = await ctx.app.inject({
      method: 'GET',
      url: '/api/external/blind-review/blind-tok-2026-01',
    });

    expect(res.statusCode).toBe(200);
    const rawText = res.body;
    const dto = res.json<Record<string, unknown>>();

    // Verify none of the PII keys exist on the response object
    expect(dto.studentName).toBeUndefined();
    expect(dto.studentId).toBeUndefined();
    expect(dto.studentEmail).toBeUndefined();
    expect(dto.supervisorName).toBeUndefined();
    expect(dto.supervisorId).toBeUndefined();

    // Cross-check against the real DB student & supervisor records for th-04
    const th04 = ctx.bundle.db.select().from(theses).where(eq(theses.id, 'th-04')).get();
    expect(th04).toBeTruthy();
    const student = ctx.bundle.db.select().from(users).where(eq(users.id, th04!.studentId)).get();
    const supervisor = th04?.primarySupervisorId
      ? ctx.bundle.db.select().from(users).where(eq(users.id, th04.primarySupervisorId)).get()
      : undefined;

    expect(student).toBeTruthy();
    expect(rawText).not.toContain(student!.fullName);
    expect(rawText).not.toContain(student!.id);
    expect(rawText).not.toContain(student!.email);
    if (supervisor) {
      expect(rawText).not.toContain(supervisor.fullName);
    }
  });

  it('returns 410 Gone in Arabic when Form 23 token is expired (> 30 days)', async () => {
    // blind-tok-2026-03 is seeded as expired 10 days ago
    const getRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/external/blind-review/blind-tok-2026-03',
    });
    expect(getRes.statusCode).toBe(410);
    assertPureArabicError(getRes.json());

    const postRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/external/blind-review/blind-tok-2026-03',
      payload: {
        recommendation: 'accept_minor_revisions',
        comments: 'ملاحظات علمية تفصيلية حول منهجية البحث.',
      },
    });
    expect(postRes.statusCode).toBe(410);
    assertPureArabicError(postRes.json());
  });

  it('returns 404 in Arabic for unknown blind review token', async () => {
    const res = await ctx.app.inject({
      method: 'GET',
      url: '/api/external/blind-review/non-existent-token-999',
    });
    expect(res.statusCode).toBe(404);
    assertPureArabicError(res.json());
  });
});
