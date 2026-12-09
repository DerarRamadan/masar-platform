import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpLeft, Sparkles } from 'lucide-react';
import {
  MasarAsyncJobBanner,
  MasarBadge,
  MasarButton,
  MasarCard,
  MasarExplainableMatchCard,
  MasarInlineTags,
  MasarNotice,
  MasarPageHeader,
  MasarSelect,
  MasarStageLockBanner,
  type AsyncJobState,
  type MatchCandidate,
  type SelectOption,
} from '@/components/masar';
import { validateSupervisorAssignment } from '@/domain/rules';
import {
  useAssignSupervisor,
  useAsyncJobPolling,
  useFacultyList,
  useMatchRecommendations,
  useStartAsyncJob,
  useThesesList,
} from '@/hooks/queries/useMasarQueries';

export function SmartMatchingLabPage() {
  const { data: theses = [] } = useThesesList();
  const { data: faculty = [] } = useFacultyList();
  const startAsyncJob = useStartAsyncJob();
  const assignSupervisor = useAssignSupervisor();

  const [manualThesisId, setManualThesisId] = useState('');
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const targetThesisId = useMemo(() => {
    if (manualThesisId && theses.some((t) => t.id === manualThesisId)) return manualThesisId;
    return theses.find((t) => !t.supervisorId)?.id ?? theses[0]?.id ?? '';
  }, [manualThesisId, theses]);

  const targetThesis = useMemo(() => theses.find((t) => t.id === targetThesisId) ?? null, [theses, targetThesisId]);
  const { data: recommendations = [] } = useMatchRecommendations(targetThesisId || undefined);
  const { data: polledJob } = useAsyncJobPolling(activeJobId);

  const thesisOptions = useMemo<SelectOption[]>(
    () => theses.map((t) => ({
      value: t.id, label: `${t.code} — ${t.title}`,
      description: t.supervisorId ? 'مسندة حالياً' : 'بانتظار إسناد مشرف',
    })),
    [theses],
  );

  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);

  const candidates = useMemo<MatchCandidate[]>(() => recommendations
    .map((rec): MatchCandidate | null => {
      const fac = facultyMap.get(rec.facultyId);
      if (!fac) return null;
      return {
        facultyId: fac.id, facultyName: fac.fullName, academicRank: fac.rank,
        specialization: fac.specializations.join('، '), similarityScore: rec.combinedScore,
        assignmentRank: rec.algorithmRank, algorithmLabel: 'Hungarian',
        sharedKeywords: rec.matchedKeywords, localActiveCount: fac.localActiveCount,
        externalActiveCount: fac.externalActiveCount, rationale: rec.explanation,
      };
    })
    .filter((c): c is MatchCandidate => c !== null)
    .sort((a, b) => a.assignmentRank - b.assignmentRank), [recommendations, facultyMap]);

  const jobBannerState: AsyncJobState = polledJob
    ? {
        id: polledJob.jobId, status: polledJob.status, label: polledJob.stepLabel,
        algorithm: 'TF-IDF + Embeddings + Hungarian', progressPercent: polledJob.progress,
        detail: polledJob.resultSummary ?? undefined,
      }
    : { status: 'idle', label: '' };

  const handleRunMatching = () => {
    if (!targetThesisId) return;
    setNotice(null);
    startAsyncJob.mutate({ type: 'smart_matching', thesisId: targetThesisId }, { onSuccess: (job) => setActiveJobId(job.jobId) });
  };

  const handleAssignCandidate = (facultyId: string) => {
    if (!targetThesisId) return;
    const fac = facultyMap.get(facultyId);
    if (!fac) return;
    const check = validateSupervisorAssignment(fac);
    if (!check.ok) { setNotice(check.message); return; }
    setAssigningId(facultyId);
    setNotice(null);
    assignSupervisor.mutate({ thesisId: targetThesisId, supervisorId: facultyId }, {
      onSuccess: () => setNotice(`تم إسناد ${fac.fullName} مشرفاً على الرسالة بنجاح.`),
      onError: (err) => setNotice(err instanceof Error ? err.message : 'تعذر إسناد المشرف.'),
      onSettled: () => setAssigningId(null),
    });
  };

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow="الذكاء التفسيري وتوزيع الأحمال" title="مختبر المطابقة الذكية للمشرفين"
        subtitle="تحليل التشابه البحثي (TF-IDF + Embeddings) وترتيب المرشحين بخوارزمية Hungarian ضمن السقف الوطني 7/7."
        actions={targetThesis ? (
          <Link to={`/supervision/theses/${targetThesis.id}`}>
            <MasarButton variant="secondary" size="sm" trailingIcon={<ArrowUpLeft className="h-4 w-4" strokeWidth={1.6} />}>مساحة الرسالة</MasarButton>
          </Link>
        ) : null}
      />
      <MasarCard chamfer="md" innerClassName="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:items-end">
          <div className="md:col-span-2">
            <MasarSelect label="اختر الرسالة المستهدفة للمطابقة" value={targetThesisId} onChange={(val) => { setManualThesisId(val); setNotice(null); }} options={thesisOptions} />
          </div>
          <MasarButton fullWidth disabled={!targetThesisId || Boolean(targetThesis?.supervisorId) || startAsyncJob.isPending} leadingIcon={<Sparkles className="h-4 w-4" strokeWidth={1.6} />} onClick={handleRunMatching}>
            {startAsyncJob.isPending ? 'جاري تشغيل المطابقة...' : 'تشغيل المطابقة الذكية'}
          </MasarButton>
        </div>
        {targetThesis?.supervisorId && (
          <MasarStageLockBanner title="الرسالة مسندة بالفعل لمشرف أكاديمي" reason="لا يمكن تشغيل المطابقة الذكية على رسالة تم اعتماد مشرفها مسبقاً." />
        )}
        {targetThesis && (
          <div className="flex flex-wrap items-center gap-3 border-t border-divider pt-3">
            <MasarBadge tone={targetThesis.supervisorId ? 'available' : 'near-cap'}>{targetThesis.supervisorId ? 'مسندة لمشرف' : 'غير مسندة'}</MasarBadge>
            <MasarInlineTags items={targetThesis.keywords} />
          </div>
        )}
      </MasarCard>
      <MasarAsyncJobBanner job={jobBannerState} onRetry={handleRunMatching} />
      {notice && <MasarNotice tone="info">{notice}</MasarNotice>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {candidates.map((candidate) => (
          <MasarExplainableMatchCard
            key={candidate.facultyId} candidate={candidate} onAssign={handleAssignCandidate}
            isAssigning={assigningId === candidate.facultyId} assigned={targetThesis?.supervisorId === candidate.facultyId}
          />
        ))}
      </div>
    </div>
  );
}

export default SmartMatchingLabPage;
