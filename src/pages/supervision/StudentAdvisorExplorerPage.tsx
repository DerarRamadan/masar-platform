import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Search, Send } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarDropzone, MasarInput, MasarPageHeader,
  MasarQuotaBar, MasarSelect, MasarSupervisorCombobox, MasarTextarea, type SupervisorOption,
} from '@/components/masar';
import { getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import { useCreateProposal, useFacultyList, useStudentsList } from '@/hooks/queries/useMasarQueries';
import { getArabicMonogram } from '@/lib/utils';

const DRAFT_KEY = 'masar_form13_draft_v1';

interface ProposalDraft {
  title: string; abstractText: string; keywordsText: string;
  pref1: string | null; pref2: string | null; pref3: string | null;
}

const EMPTY_DRAFT: ProposalDraft = { title: '', abstractText: '', keywordsText: '', pref1: null, pref2: null, pref3: null };

export function StudentAdvisorExplorerPage() {
  const { data: faculty = [] } = useFacultyList();
  const { data: students = [] } = useStudentsList();
  const createProposal = useCreateProposal();

  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('all');
  const [draft, setDraft] = useState<ProposalDraft>(() => {
    try {
      const raw = globalThis.localStorage?.getItem(DRAFT_KEY);
      return raw ? { ...EMPTY_DRAFT, ...(JSON.parse(raw) as Partial<ProposalDraft>) } : EMPTY_DRAFT;
    } catch { return EMPTY_DRAFT; }
  });
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    try { globalThis.localStorage?.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* noop */ }
  }, [draft]);

  const tagOptions = useMemo(() => {
    const tags = Array.from(new Set(faculty.flatMap((f) => f.specializations)));
    return [{ value: 'all', label: 'كل التخصصات البحثية' }, ...tags.map((t) => ({ value: t, label: t }))];
  }, [faculty]);

  const filteredFaculty = useMemo(() => faculty.filter((f) => {
    const q = search.trim().toLowerCase();
    const byText = !q || f.fullName.toLowerCase().includes(q) || f.specializations.some((s) => s.toLowerCase().includes(q));
    return byText && (tagFilter === 'all' || f.specializations.includes(tagFilter));
  }), [faculty, search, tagFilter]);

  const supervisorOptions: SupervisorOption[] = useMemo(() => faculty.map((f) => ({
    id: f.id, name: f.fullName, academicRank: f.rank, specialization: f.specializations.join('، '),
    localActiveCount: f.localActiveCount, externalActiveCount: f.externalActiveCount,
    externalUniversities: f.externalUniversities, maxQuota: NATIONAL_SUPERVISION_CAP,
  })), [faculty]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (draft.title.trim().length < 8 || draft.abstractText.trim().length < 20) {
      setFormError('يرجى إدخال عنوان خطة البحث وملخص بحثي لا يقل عن 20 حرفاً.');
      return;
    }
    const ranked = [draft.pref1, draft.pref2, draft.pref3].filter((id): id is string => Boolean(id));
    const keywords = draft.keywordsText.split(/[،,]/).map((k) => k.trim()).filter(Boolean);
    createProposal.mutate(
      {
        title: draft.title.trim(), abstract: draft.abstractText.trim(),
        keywords: keywords.length > 0 ? keywords : ['هندسة البرمجيات', 'نموذج 13'],
        studentId: students[0]?.id ?? 'stu-01', preferredSupervisorId: draft.pref1, rankedSupervisorIds: ranked,
      },
      {
        onSuccess: () => {
          setSubmitted(true); setDraft(EMPTY_DRAFT); setFile(null);
          try { globalThis.localStorage?.removeItem(DRAFT_KEY); } catch { /* noop */ }
        },
        onError: (err) => setFormError(err instanceof Error ? err.message : 'تعذر إرسال خطة البحث (نموذج 13).'),
      },
    );
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="بوابة الطالب · نموذج 13"
        title="دليل المشرفين وخطة البحث (نموذج 13)"
        subtitle="استعرض النصاب الوطني 7/7 لأعضاء التدريس ورتّب رغباتك الثلاث (1-2-3) لإدراجها في حوض المطابقة الذكية"
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MasarInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالاسم أو التخصص..." leadingIcon={<Search className="h-4 w-4" strokeWidth={1.6} />} />
            <MasarSelect value={tagFilter} onChange={setTagFilter} options={tagOptions} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredFaculty.slice(0, 8).map((member) => {
              const total = getFacultyTotalLoad(member);
              const tone = total >= 7 ? 'full-cap' : total === 6 ? 'near-cap' : 'available';
              return (
                <MasarCard key={member.id} chamfer="md" interactive className="h-full">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-active-bg font-headline text-title-md text-primary masar-chamfer-xs">{getArabicMonogram(member.fullName)}</span>
                      <div><p className="text-body-sm font-semibold text-on-surface">{member.fullName}</p><p className="text-label-sm text-on-surface-muted">{member.rank}</p></div>
                    </div>
                    <MasarBadge tone={tone}>{total >= 7 ? 'مكتمل 7/7' : 'متاح'}</MasarBadge>
                  </div>
                  <p className="mt-2 text-label-sm text-on-surface-muted">{member.specializations.join(' · ')}</p>
                  <div className="mt-3"><MasarQuotaBar localCount={member.localActiveCount} externalCount={member.externalActiveCount} compact /></div>
                </MasarCard>
              );
            })}
          </div>
        </div>

        <MasarCard chamfer="lg" className="lg:col-span-5">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md text-on-surface">اعتماد خطة البحث (نموذج 13)</h2>
              <MasarBadge tone="info">مسودة محفوظة تلقائياً</MasarBadge>
            </div>
            <MasarInput label="عنوان خطة البحث المقترحة" value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} placeholder="أدخل عنواناً علمياً دقيقاً..." />
            <MasarTextarea label="الملخص البحثي" rows={3} value={draft.abstractText} onChange={(e) => setDraft((d) => ({ ...d, abstractText: e.target.value }))} placeholder="المشكلة البحثية والمنهجية والنتائج المتوقعة..." />
            <MasarInput label="الكلمات المفتاحية (مفصولة بفاصلة)" value={draft.keywordsText} onChange={(e) => setDraft((d) => ({ ...d, keywordsText: e.target.value }))} placeholder="الذكاء الاصطناعي، هندسة البرمجيات، الأنظمة الذكية" />
            <MasarSupervisorCombobox label="الرغبة الأولى — المشرف المقترح (1)" supervisors={supervisorOptions} value={draft.pref1} onChange={(v) => setDraft((d) => ({ ...d, pref1: v }))} />
            <MasarSupervisorCombobox label="الرغبة الثانية — المشرف البديل (2)" supervisors={supervisorOptions} value={draft.pref2} onChange={(v) => setDraft((d) => ({ ...d, pref2: v }))} />
            <MasarSupervisorCombobox label="الرغبة الثالثة — المشرف البديل (3)" supervisors={supervisorOptions} value={draft.pref3} onChange={(v) => setDraft((d) => ({ ...d, pref3: v }))} />
            <MasarDropzone label="ملف خطة البحث (نموذج 13 PDF)" accept=".pdf" selectedFileName={file?.name} selectedFileSize={file ? `${(file.size / 1024).toFixed(1)} KB` : undefined} onFileSelect={(f) => setFile({ name: f.name, size: f.size })} onClear={() => setFile(null)} />
            {formError && <p className="text-body-sm font-medium text-status-full-cap">{formError}</p>}
            {submitted && <p className="inline-flex items-center gap-1.5 text-body-sm font-medium text-status-available"><CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />تم إرسال نموذج 13 وإدراج رغباتك في حوض المطابقة الذكية.</p>}
            <MasarButton type="submit" fullWidth disabled={createProposal.isPending} leadingIcon={<Send className="h-4 w-4" strokeWidth={1.6} />}>
              {createProposal.isPending ? 'جاري الإرسال...' : 'إرسال خطة البحث ورغبات الإشراف (نموذج 13)'}
            </MasarButton>
          </form>
        </MasarCard>
      </div>
    </div>
  );
}

export default StudentAdvisorExplorerPage;
