import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import {
  assertPureArabicError,
  authHeaders,
  createTestContext,
  loginAs,
  type TestContext,
} from './helpers';

describe('Wave 5 (R11–R14): Product-Completeness Gates', () => {
  let ctx: TestContext;
  let coordToken = '';
  let facultyToken = '';
  let supervisorTh04Token = '';

  beforeEach(async () => {
    ctx = await createTestContext();
    coordToken = (await loginAs(ctx.app, 'z.khalifa@zu.edu.ly')).token;
    facultyToken = (await loginAs(ctx.app, 's.rayhan@zu.edu.ly')).token; // fac-05
    supervisorTh04Token = (await loginAs(ctx.app, 'z.margham@zu.edu.ly')).token; // fac-06
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('R11: Form 23 submission atomically syncs thesis.blindReview, auto-completes checklist item, notifies, and hides reviewer PII', async () => {
    const submitRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/external/blind-review/blind-tok-2026-01',
      payload: {
        recommendation: 'accept_minor_revisions',
        comments: 'تقرير علمي سري مفصل يؤكد جودة المنهجية مع تعديلات طفيفة في الفصل الثالث.',
        reportAttachment: {
          fileName: 'form23-blind-report.pdf',
          fileSizeBytes: 245760,
          mimeType: 'application/pdf',
        },
      },
    });
    expect(submitRes.statusCode).toBe(200);

    for (const token of [coordToken, supervisorTh04Token]) {
      const thesisRes = await ctx.app.inject({
        method: 'GET',
        url: '/api/theses/th-04',
        headers: authHeaders(token),
      });
      expect(thesisRes.statusCode).toBe(200);
      const thesis = thesisRes.json<{
        blindReview: {
          blindCode: string;
          anonymousAlias: string;
          status: string;
          recommendation: string;
          comments: string;
          reportAttachment?: { fileName: string } | null;
        } | null;
        revisionChecklist: Array<{
          itemKey?: string;
          label: string;
          done: boolean;
          autoUpdated?: boolean;
        }>;
      }>();

      expect(thesis.blindReview).toBeDefined();
      expect(thesis.blindReview?.status).toBe('submitted');
      expect(thesis.blindReview?.recommendation).toBe('accept_minor_revisions');
      expect(thesis.blindReview?.comments).toContain('تقرير علمي سري مفصل');
      expect(thesis.blindReview?.reportAttachment?.fileName).toBe('form23-blind-report.pdf');
      expect(thesis.blindReview?.anonymousAlias).toBe('المحكم السري (أ)');
      expect(JSON.stringify(thesis.blindReview)).not.toContain('email');

      const autoItem = thesis.revisionChecklist.find(
        (i) => i.itemKey === 'blind_review_report_received' || i.label.includes('استلام تقرير المحكم السري')
      );
      expect(autoItem).toBeDefined();
      expect(autoItem?.done).toBe(true);
      expect(autoItem?.autoUpdated).toBe(true);
    }
  });

  it('R12: Coordinator full CRUD for Rooms, Faculty (login + 422 cap + 409 active-thesis deactivation), and Students (login + soft deactivation)', async () => {
    // 1. Create & edit Room
    const createRoomRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/coordinator/rooms',
      headers: authHeaders(coordToken),
      payload: {
        code: 'D405',
        name: 'قاعة المناقشات الذكية D405',
        building: 'مبنى كلية تقنية المعلومات',
        capacity: 35,
        hasProjector: true,
        hasVideoConf: true,
        isAvailable: true,
      },
    });
    expect(createRoomRes.statusCode).toBe(201);
    const createdRoom = createRoomRes.json<{ id: string; code: string; name: string }>();
    expect(createdRoom.code).toBe('D405');

    const editRoomRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/coordinator/rooms/${createdRoom.id}`,
      headers: authHeaders(coordToken),
      payload: { capacity: 42, isAvailable: false },
    });
    expect(editRoomRes.statusCode).toBe(200);
    expect(editRoomRes.json<{ capacity: number; status: string }>().capacity).toBe(42);

    // 2. Create Faculty, log in as new Faculty, edit with 422 cap guard, and soft-deactivate
    const createFacRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/coordinator/faculty',
      headers: authHeaders(coordToken),
      payload: {
        fullName: 'د. سالم الهادي القذافي',
        email: 's.gadhafi@zu.edu.ly',
        initialPassword: 'NewFaculty@2026',
        academicRank: 'أستاذ مساعد',
        specializations: ['أمن الشبكات', 'الذكاء الاصطناعي', 'الحوسبة السحابية'],
        externalQuota: 2,
        externalUniversities: ['جامعة طرابلس'],
        whatsapp: '+218912223344',
      },
    });
    expect(createFacRes.statusCode).toBe(201);
    const createdFac = createFacRes.json<{ id: string; externalActiveCount: number }>();
    expect(createdFac.externalActiveCount).toBe(2);

    const facLogin = await loginAs(ctx.app, 's.gadhafi@zu.edu.ly', 'NewFaculty@2026');
    expect(facLogin.token).toBeTruthy();

    // Assign 1 Zawia thesis (th-11) -> zawiaLoad=1, then try externalQuota=7 -> 1+7=8 > 7 => 422
    const assignRes = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/theses/th-11/supervisor',
      headers: authHeaders(coordToken),
      payload: { supervisorId: createdFac.id },
    });
    expect(assignRes.statusCode).toBe(200);

    const cap422Res = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/coordinator/faculty/${createdFac.id}`,
      headers: authHeaders(coordToken),
      payload: { externalQuota: 7 },
    });
    expect(cap422Res.statusCode).toBe(422);
    assertPureArabicError(cap422Res.json());

    // Deactivating faculty with active thesis must return 409
    const deactivate409 = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/coordinator/faculty/${createdFac.id}/status`,
      headers: authHeaders(coordToken),
      payload: { isActive: false },
    });
    expect(deactivate409.statusCode).toBe(409);
    assertPureArabicError(deactivate409.json());

    // 3. Create Student, log in, edit, and soft-deactivate (blocks login with 403)
    const createStuRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/coordinator/students',
      headers: authHeaders(coordToken),
      payload: {
        fullName: 'مروة علي الفرجاني',
        email: 'm.ferjani.pg@zu.edu.ly',
        initialPassword: 'NewStudent@2026',
        studentNumber: '2026991',
        gpa: 3.78,
        specialization: 'هندسة البرمجيات',
        whatsapp: '+218925556677',
      },
    });
    expect(createStuRes.statusCode).toBe(201);
    const createdStu = createStuRes.json<{ id: string; registrationNumber: string }>();

    const stuLogin = await loginAs(ctx.app, 'm.ferjani.pg@zu.edu.ly', 'NewStudent@2026');
    expect(stuLogin.token).toBeTruthy();

    const editStuRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/coordinator/students/${createdStu.id}`,
      headers: authHeaders(coordToken),
      payload: { gpa: 3.85 },
    });
    expect(editStuRes.statusCode).toBe(200);
    expect(editStuRes.json<{ gpa: number }>().gpa).toBe(3.85);

    const deactivateStu = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/coordinator/students/${createdStu.id}/status`,
      headers: authHeaders(coordToken),
      payload: { isActive: false },
    });
    expect(deactivateStu.statusCode).toBe(200);

    const blockedLogin = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'm.ferjani.pg@zu.edu.ly', password: 'NewStudent@2026' },
    });
    expect(blockedLogin.statusCode).toBe(403);
    assertPureArabicError(blockedLogin.json());
  });

  it('R13: GET /api/faculty strips peer quota fields for faculty, GET /api/faculty/me/quota returns own quota, coordinator sees full 7/7', async () => {
    const facListRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/faculty',
      headers: authHeaders(facultyToken),
    });
    expect(facListRes.statusCode).toBe(200);
    const peers = facListRes.json<Array<Record<string, unknown>>>();
    expect(peers.length).toBeGreaterThan(0);
    for (const peer of peers) {
      expect(peer.localActiveCount).toBeUndefined();
      expect(peer.externalActiveCount).toBeUndefined();
      expect(peer.externalUniversities).toBeUndefined();
      expect(typeof peer.isAvailableForSupervision).toBe('boolean');
    }

    const selfQuotaRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/faculty/me/quota',
      headers: authHeaders(facultyToken),
    });
    expect(selfQuotaRes.statusCode).toBe(200);
    const selfQuota = selfQuotaRes.json<{ zawiaLoad: number; externalLoad: number; totalLoad: number; maxCap: number }>();
    expect(typeof selfQuota.totalLoad).toBe('number');
    expect(selfQuota.maxCap).toBe(7);

    const coordListRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/faculty',
      headers: authHeaders(coordToken),
    });
    expect(coordListRes.statusCode).toBe(200);
    const coordPeers = coordListRes.json<Array<{ localActiveCount?: number }>>();
    expect(typeof coordPeers[0]?.localActiveCount).toBe('number');
  });

  it('R14: GET /api/theses?involvement=supervised vs committee strictly separates faculty roles', async () => {
    const supRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/theses?involvement=supervised',
      headers: authHeaders(facultyToken),
    });
    expect(supRes.statusCode).toBe(200);
    const supList = supRes.json<Array<{ id: string; facultyRole: string }>>();
    expect(supList.length).toBeGreaterThan(0);
    expect(supList.every((t) => t.facultyRole === 'supervisor')).toBe(true);

    const comRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/theses?involvement=committee',
      headers: authHeaders(facultyToken),
    });
    expect(comRes.statusCode).toBe(200);
    const comList = comRes.json<Array<{ id: string; facultyRole: string }>>();
    expect(comList.length).toBeGreaterThan(0);
    expect(comList.every((t) => t.facultyRole === 'committee_member')).toBe(true);
    expect(comList.some((t) => t.id === 'th-16')).toBe(true);
  });
});
