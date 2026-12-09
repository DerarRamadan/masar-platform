import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, Send } from 'lucide-react';
import {
  ChamferedTagInput,
  MasarBadge,
  MasarButton,
  MasarCard,
  MasarDropzone,
  MasarForm,
  MasarInput,
  MasarNotice,
  MasarStageLockBanner,
  MasarSupervisorCombobox,
  MasarTextarea,
  type SupervisorOption,
} from '@/components/masar';
import { createThesisProposalInputSchema, formatZodErrorToArabic } from '@/domain/validation';
import {
  useAddThesisVersion,
  useCreateProposal,
  useThesesList,
} from '@/hooks/queries/useMasarQueries';
import { MasarApiError, extractArabicErrorMessage } from '@/lib/apiErrors';
import { useUiStore } from '@/stores/useUiStore';

const DEFAULT_DRAFT_KEY = 'masar_form13_draft_v1';

interface ProposalDraft {
  title: string;
  abstractText: string;
  keywords: string[];
  pref1: string | null;
  pref2: string | null;
  pref3: string | null;
}

const EMPTY_DRAFT: ProposalDraft = {
  title: '',
  abstractText: '',
  keywords: [],
  pref1: null,
  pref2: null,
  pref3: null,
};

export interface MasarForm13CardProps {
  supervisorOptions: SupervisorOption[];
  defaultStudentId: string;
  draftKey?: string;
}

export function MasarForm13Card({
  supervisorOptions,
  defaultStudentId,
  draftKey = DEFAULT_DRAFT_KEY,
}: MasarForm13CardProps) {
  const activeUserId = useUiStore((s) => s.activeUserId);
  const { data: theses = [] } = useThesesList();
  const createProposal = useCreateProposal();
  const addVersion = useAddThesisVersion();

  const [draft, setDraft] = useState<ProposalDraft>(() => {
    try {
      const raw = globalThis.localStorage?.getItem(draftKey);
      if (!raw) return EMPTY_DRAFT;
      const parsed = JSON.parse(raw) as Partial<ProposalDraft>;
      return {
        ...EMPTY_DRAFT,
        ...parsed,
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      };
    } catch {
      return EMPTY_DRAFT;
    }
  });
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [createdThesisId, setCreatedThesisId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      globalThis.localStorage?.setItem(draftKey, JSON.stringify(draft));
    } catch {
      /* noop */
    }
  }, [draft, draftKey]);

  const activeThesis = useMemo(
    () =>
      theses.find(
        (t) =>
          (t.studentId === activeUserId || t.studentId === defaultStudentId) &&
          t.stage !== 'completed_form25'
      ),
    [theses, activeUserId, defaultStudentId]
  );

  const pref1Options = useMemo(
    () =>
      supervisorOptions.filter(
        (opt) => opt.id !== draft.pref2 && opt.id !== draft.pref3
      ),
    [supervisorOptions, draft.pref2, draft.pref3]
  );
  const pref2Options = useMemo(
    () =>
      supervisorOptions.filter(
        (opt) => opt.id !== draft.pref1 && opt.id !== draft.pref3
      ),
    [supervisorOptions, draft.pref1, draft.pref3]
  );
  const pref3Options = useMemo(
    () =>
      supervisorOptions.filter(
        (opt) => opt.id !== draft.pref1 && opt.id !== draft.pref2
      ),
    [supervisorOptions, draft.pref1, draft.pref2]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setCreatedThesisId(null);

    if (activeThesis) {
      setFormError('لديك رسالة علمية قائمة بالفعل ولا يمكن تقديم نموذج 13 ثانٍ.');
      return;
    }

    const errors: Record<string, string> = {};
    if (!draft.pref1) {
      errors.preferredSupervisorId = 'يرجى اختيار الرغبة الأولى للمشرف المقترح.';
    }
    if (!file) {
      errors.file = 'يرجى إرفاق ملف خطة البحث بصيغة PDF قبل الإرسال.';
    }

    const ranked = [draft.pref1, draft.pref2, draft.pref3].filter(
      (id): id is string => Boolean(id)
    );
    const parsed = createThesisProposalInputSchema.safeParse({
      title: draft.title.trim(),
      abstract: draft.abstractText.trim(),
      keywords: draft.keywords,
      studentId: activeUserId ?? defaultStudentId,
      preferredSupervisorId: draft.pref1,
      rankedSupervisorIds: ranked,
    });

    if (!parsed.success) {
      const f = formatZodErrorToArabic(parsed.error);
      Object.assign(errors, f.fieldErrors);
      setFieldErrors(errors);
      setFormError(f.message);
      return;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(Object.values(errors)[0] ?? null);
      return;
    }

    try {
      const created = await createProposal.mutateAsync(parsed.data);
      if (file) {
        await addVersion.mutateAsync({
          thesisId: created.id,
          fileName: file.name,
          fileSizeBytes: Math.max(1024, file.size),
          storageType: 'upload',
          fileUrl: `/uploads/${encodeURIComponent(file.name)}`,
        });
      }
      setCreatedThesisId(created.id);
      setDraft(EMPTY_DRAFT);
      setFile(null);
      try {
        globalThis.localStorage?.removeItem(draftKey);
      } catch {
        /* noop */
      }
    } catch (err) {
      if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
      setFormError(extractArabicErrorMessage(err, 'تعذر إرسال خطة البحث (نموذج 13).'));
    }
  };

  const isLocked = Boolean(activeThesis);

  return (
    <MasarCard chamfer="lg" className="lg:col-span-5">
      <MasarForm
        onSubmit={handleSubmit}
        showRequiredLegend
        errorCount={Object.keys(fieldErrors).length}
        className="space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-headline-md text-on-surface">
            اعتماد خطة البحث (نموذج 13)
          </h2>
          <MasarBadge tone="info">مسودة محفوظة تلقائياً</MasarBadge>
        </div>

        {activeThesis && (
          <MasarStageLockBanner
            title="تم تقديم خطة البحث مسبقاً"
            reason={`لديك رسالة مسجلة برمز ${activeThesis.code} ولا يمكن تقديم نموذج 13 مكرر.`}
            actionLabel="الانتقال إلى مساحة الرسالة"
            actionTo={`/supervision/theses/${activeThesis.id}`}
          />
        )}

        <MasarInput
          label="عنوان خطة البحث المقترحة"
          required
          disabled={isLocked}
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder="أدخل عنواناً علمياً دقيقاً..."
          error={fieldErrors.title}
        />

        <MasarTextarea
          label="الملخص البحثي"
          required
          disabled={isLocked}
          rows={3}
          value={draft.abstractText}
          onChange={(e) => setDraft((d) => ({ ...d, abstractText: e.target.value }))}
          placeholder="المشكلة البحثية والمنهجية والنتائج المتوقعة..."
          error={fieldErrors.abstract}
        />

        <ChamferedTagInput
          label="الكلمات المفتاحية"
          required
          disabled={isLocked}
          value={draft.keywords}
          onChange={(keywords) => setDraft((d) => ({ ...d, keywords }))}
          minTags={1}
          maxTags={8}
          error={fieldErrors.keywords}
          helperText="أضف كلمة مفتاحية واحدة على الأقل (اضغط Enter أو زر + إضافة)."
        />

        <MasarSupervisorCombobox
          label="الرغبة الأولى — المشرف المقترح (1)"
          required
          disabled={isLocked}
          supervisors={pref1Options}
          value={draft.pref1}
          onChange={(v) => setDraft((d) => ({ ...d, pref1: v }))}
          error={fieldErrors.preferredSupervisorId}
        />

        <MasarSupervisorCombobox
          label="الرغبة الثانية — المشرف البديل (2)"
          disabled={isLocked}
          supervisors={pref2Options}
          value={draft.pref2}
          onChange={(v) => setDraft((d) => ({ ...d, pref2: v }))}
        />

        <MasarSupervisorCombobox
          label="الرغبة الثالثة — المشرف البديل (3)"
          disabled={isLocked}
          supervisors={pref3Options}
          value={draft.pref3}
          onChange={(v) => setDraft((d) => ({ ...d, pref3: v }))}
        />

        <MasarDropzone
          label="ملف خطة البحث (نموذج 13 PDF)"
          accept=".pdf"
          allowedTypes={['.pdf']}
          maxSizeMB={20}
          required
          disabled={isLocked}
          selectedFileName={file?.name}
          selectedFileSize={file ? `${(file.size / 1024).toFixed(1)} KB` : undefined}
          onFileSelect={(f) => setFile({ name: f.name, size: f.size })}
          onClear={() => setFile(null)}
          error={fieldErrors.file}
        />

        {formError && <MasarNotice tone="full-cap">{formError}</MasarNotice>}

        {createdThesisId && (
          <MasarNotice
            tone="available"
            icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />}
          >
            <span>تم إرسال نموذج 13 وحفظ خطة البحث في قاعدة البيانات. </span>
            <Link
              to={`/supervision/theses/${createdThesisId}`}
              className="font-semibold underline"
            >
              عرض ملف الرسالة
            </Link>
          </MasarNotice>
        )}

        <MasarButton
          type="submit"
          fullWidth
          disabled={isLocked || createProposal.isPending || addVersion.isPending}
          leadingIcon={<Send className="h-4 w-4" strokeWidth={1.6} />}
        >
          {createProposal.isPending || addVersion.isPending
            ? 'جاري الإرسال...'
            : 'إرسال خطة البحث ورغبات الإشراف (نموذج 13)'}
        </MasarButton>
      </MasarForm>
    </MasarCard>
  );
}
