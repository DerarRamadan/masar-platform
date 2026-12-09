import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { seedDatabase } from '../db/seed';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('6. Better Auth, JWT/Bearer, RBAC, Profile Persistence & Idempotent Seed', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestContext();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('returns 401 in Arabic for unauthenticated access to protected routes', async () => {
    const resSettings = await ctx.app.inject({
      method: 'GET',
      url: '/api/admin/settings',
    });
    expect(resSettings.statusCode).toBe(401);
    assertPureArabicError(resSettings.json());

    const resProfile = await ctx.app.inject({
      method: 'GET',
      url: '/api/profile',
    });
    expect(resProfile.statusCode).toBe(401);
    assertPureArabicError(resProfile.json());
  });

  it('returns 403 in Arabic when a student calls /api/admin/settings', async () => {
    const stuAuth = await loginAs(ctx.app, 'a.shaibani.pg@zu.edu.ly');

    const getRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/admin/settings',
      headers: authHeaders(stuAuth.token),
    });
    expect(getRes.statusCode).toBe(403);
    assertPureArabicError(getRes.json());

    const patchRes = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/admin/settings',
      headers: authHeaders(stuAuth.token),
      payload: {
        activeSemester: 'ربيع 2027',
        nationalSupervisionCap: 7,
        blindReviewWindowDays: 30,
        matchingWeights: { w1: 45, w2: 35, w3: 20 },
        pdfHeaderUniversity: 'جامعة الزاوية',
        pdfHeaderFaculty: 'كلية تقنية المعلومات',
        pdfHeaderDepartment: 'قسم هندسة البرمجيات',
      },
    });
    expect(patchRes.statusCode).toBe(403);
    assertPureArabicError(patchRes.json());
  });

  it('issues Better Auth JWT via /api/auth/token and authenticates /api/auth/me', async () => {
    const coordAuth = await loginAs(ctx.app, 'z.khalifa@zu.edu.ly');

    const meRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: authHeaders(coordAuth.token),
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json<{ user: { role: string; email: string } }>().user.role).toBe('coordinator');

    const jwtRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/auth/token',
      headers: authHeaders(coordAuth.token),
    });
    expect(jwtRes.statusCode).toBe(200);
    const jwtBody = jwtRes.json<{ token?: string }>();
    expect(jwtBody.token).toBeTruthy();
    expect(jwtBody.token!.split('.')).toHaveLength(3);
  });

  it('persists PATCH /api/profile (fontSizeScale: 125, whatsapp, specialization tags) in SQLite', async () => {
    const facAuth = await loginAs(ctx.app, 's.rayhan@zu.edu.ly');

    const patchRes = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/profile',
      headers: authHeaders(facAuth.token),
      payload: {
        fontSizeScale: '125',
        whatsapp: '+218915554433',
        specializations: ['الحوسبة السحابية', 'هندسة البرمجيات', 'النظم الموزعة', 'الأمن السيبراني'],
      },
    });
    expect(patchRes.statusCode).toBe(200);

    // Re-fetch from SQLite to confirm persistence
    const refetchRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/profile',
      headers: authHeaders(facAuth.token),
    });
    expect(refetchRes.statusCode).toBe(200);
    const profile = refetchRes.json<{
      fontSizeScale: string;
      whatsapp: string;
      specializations: string[];
    }>();
    expect(profile.fontSizeScale).toBe('125');
    expect(profile.whatsapp).toBe('+218915554433');
    expect(profile.specializations).toContain('الأمن السيبراني');
    expect(profile.specializations).toHaveLength(4);
  });

  it('guarantees idempotent seeding with zero duplicate rows on repeated runs', async () => {
    const first = await seedDatabase(ctx.bundle.db);
    const second = await seedDatabase(ctx.bundle.db);
    expect(second).toEqual(first);
    expect(second.facultyCount).toBe(25);
    expect(second.roomsCount).toBe(15);
    expect(second.thesesCount).toBeGreaterThanOrEqual(12);
  });
});
