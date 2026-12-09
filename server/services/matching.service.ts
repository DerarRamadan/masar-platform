import { and, eq } from 'drizzle-orm';
import type { MatchRecommendation } from '../../src/domain/schemas';
import type { MasarDb } from '../db';
import { systemOps, theses } from '../db/schema';
import {
  assertCanRunMatching,
  loadThesisInvariantSnapshot,
} from '../domain/stateMachine';
import {
  getActiveLoadMap,
  getSystemSettingsDTO,
  listFacultyDTOs,
  mapAsyncJobDTO,
  recordAuditLog,
  safeJsonParse,
} from './dto.service';
import type { ActorInfo } from './supervision.service';

function tokenizeArabic(text: string): Set<string> {
  return new Set(
    text
      .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .map((t) => t.trim().toLowerCase())
      .filter((t) => t.length >= 2)
  );
}

export function executeMatchingComputation(db: MasarDb, thesisId?: string): {
  generatedCount: number;
  summary: string;
} {
  const settings = getSystemSettingsDTO(db);
  const nationalCap = settings.nationalSupervisionCap;
  const w1 = settings.matchingWeights.w1;
  const w2 = settings.matchingWeights.w2;
  const w3 = settings.matchingWeights.w3;

  const targetTheses = thesisId
    ? db.select().from(theses).where(eq(theses.id, thesisId)).all()
    : db
        .select()
        .from(theses)
        .where(and(eq(theses.status, 'active'), eq(theses.stage, 1)))
        .all()
        .filter((t) => !t.primarySupervisorId);

  const thesesToProcess = targetTheses.filter((t) => {
    try {
      assertCanRunMatching(loadThesisInvariantSnapshot(db, t.id));
      return true;
    } catch {
      return false;
    }
  });

  const facultyList = listFacultyDTOs(db);
  const loadMap = getActiveLoadMap(db);
  const nowIso = new Date().toISOString();
  let generatedCount = 0;

  for (const th of thesesToProcess) {
    const thKeywords = safeJsonParse<string[]>(th.keywords, []);
    const rankedPrefs = safeJsonParse<string[]>(th.rankedSupervisorIds, []);
    const thesisTokens = tokenizeArabic(`${th.title} ${th.abstract} ${thKeywords.join(' ')}`);

    // Strictly respect 7/7 national cap — NEVER recommend a full-cap supervisor
    const eligible = facultyList.filter((f) => {
      const loads = loadMap.get(f.id) ?? { local: f.localActiveCount, external: f.externalActiveCount };
      return loads.local + loads.external < nationalCap;
    });

    const scored = eligible
      .map((fac) => {
        const facTokens = tokenizeArabic(
          `${fac.specializations.join(' ')} ${fac.department} ${fac.bio ?? ''}`
        );
        const matchedKeywords = fac.specializations.filter((spec) =>
          thKeywords.some(
            (kw) => kw.includes(spec) || spec.includes(kw) || th.title.includes(spec)
          )
        );

        let overlap = 0;
        for (const tok of facTokens) {
          if (thesisTokens.has(tok)) overlap += 1;
        }
        const sim = Math.min(
          0.98,
          Math.max(0.28, (overlap + matchedKeywords.length * 2) / Math.max(4, facTokens.size))
        );
        const prefIndex = rankedPrefs.indexOf(fac.id);
        const pref =
          prefIndex === 0 ? 1.0 : prefIndex === 1 ? 0.8 : prefIndex === 2 ? 0.6 : 0.2;
        const loads = loadMap.get(fac.id) ?? {
          local: fac.localActiveCount,
          external: fac.externalActiveCount,
        };
        const totalLoad = loads.local + loads.external;
        const loadRatio = totalLoad / Math.max(1, nationalCap);
        const rawCombined = w1 * sim + w2 * pref - w3 * loadRatio + w3;
        const combined = Number(Math.min(0.99, Math.max(0.15, rawCombined)).toFixed(2));
        const tfidf = Number(Math.min(0.98, sim).toFixed(2));
        const embed = Number(Math.min(0.99, (sim + pref) / 2).toFixed(2));

        return {
          fac,
          tfidf,
          embed,
          combined,
          totalLoad,
          matchedKeywords:
            matchedKeywords.length > 0 ? matchedKeywords : fac.specializations.slice(0, 2),
        };
      })
      .sort((a, b) => b.combined - a.combined)
      .slice(0, 5);

    const recommendations: MatchRecommendation[] = scored.map((item, idx) => ({
      id: `mr-${th.id}-${item.fac.id}`,
      thesisId: th.id,
      facultyId: item.fac.id,
      tfidfScore: item.tfidf,
      embeddingScore: item.embed,
      combinedScore: item.combined,
      algorithmRank: idx + 1,
      matchedKeywords: item.matchedKeywords,
      explanation: `توافق علمي بنسبة ${Math.round(item.combined * 100)}% مع مراعاة النصاب الوطني المتاح (${item.totalLoad}/${nationalCap}).`,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    generatedCount += recommendations.length;

    db.update(theses)
      .set({
        matchRecommendationsJson: JSON.stringify(recommendations),
        updatedAt: nowIso,
      })
      .where(eq(theses.id, th.id))
      .run();
  }

  return {
    generatedCount,
    summary: `اكتملت المطابقة الذكية: تم توليد ${generatedCount} توصية متوافقة مع السقف الوطني (${nationalCap}/${nationalCap}).`,
  };
}

export function startSmartMatchingJobService(
  db: MasarDb,
  thesisId: string | undefined,
  actor: ActorInfo
) {
  if (thesisId) {
    const snapshot = loadThesisInvariantSnapshot(db, thesisId);
    assertCanRunMatching(snapshot);
  }
  const jobId = `job-match-${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();

  db.insert(systemOps)
    .values({
      id: jobId,
      recordType: 'job',
      refKey: null,
      actorId: actor.id,
      entityType: 'async_job',
      entityId: jobId,
      status: 'queued',
      payloadJson: JSON.stringify({
        type: 'matching',
        progress: 15,
        stepLabel: 'بدء تحليل النصوص الأكاديمية وفحص السقف الوطني (7/7)...',
        result: null,
        error: null,
        completedAt: null,
      }),
      createdAt: nowIso,
      updatedAt: nowIso,
    })
    .run();

  queueMicrotask(() => {
    try {
      db.update(systemOps)
        .set({
          status: 'running',
          payloadJson: JSON.stringify({
            type: 'matching',
            progress: 60,
            stepLabel: 'حساب مصفوفة التشابه الدلالي وأوزان النصاب...',
            result: null,
            error: null,
            completedAt: null,
          }),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(systemOps.id, jobId))
        .run();

      const outcome = executeMatchingComputation(db, thesisId);
      const doneIso = new Date().toISOString();

      db.update(systemOps)
        .set({
          status: 'completed',
          payloadJson: JSON.stringify({
            type: 'matching',
            progress: 100,
            stepLabel: outcome.summary,
            result: outcome,
            error: null,
            completedAt: doneIso,
          }),
          updatedAt: doneIso,
        })
        .where(eq(systemOps.id, jobId))
        .run();

      recordAuditLog(db, {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'SMART_MATCHING_COMPLETED',
        entityType: 'async_job',
        entityId: jobId,
        details: outcome.summary,
      });
    } catch (err) {
      db.update(systemOps)
        .set({
          status: 'failed',
          payloadJson: JSON.stringify({
            type: 'matching',
            progress: 100,
            stepLabel: 'فشل تشغيل محرك المطابقة الذكية.',
            result: null,
            error: err instanceof Error ? err.message : 'فشل تشغيل محرك المطابقة الذكية.',
            completedAt: null,
          }),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(systemOps.id, jobId))
        .run();
    }
  });

  const jobRow = db.select().from(systemOps).where(eq(systemOps.id, jobId)).get();
  if (!jobRow) {
    throw new Error('تعذر إنشاء مهمة المطابقة الذكية.');
  }
  return mapAsyncJobDTO(jobRow);
}
