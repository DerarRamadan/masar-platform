import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  MessageCircle,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import * as Switch from '@radix-ui/react-switch';
import type { FontScale, PersonalDocument, UserPreferences } from '@/domain/schemas';
import {
  changePasswordInputSchema,
  formatZodErrorToArabic,
  updateProfileInputSchema,
} from '@/domain/validation';
import { MasarApiError, extractArabicErrorMessage } from '@/lib/apiErrors';
import type { UserProfileRecord } from '@/repositories';
import { buildWhatsAppUrl, cn, getArabicMonogram } from '@/lib/utils';
import { MasarFontSizeControl } from './MasarAccountChrome';
import { ChamferedTagInput } from './ChamferedTagInput';
import { MasarDataTable, MasarQuotaBar } from './MasarDataDisplay';
import { MasarForm } from './MasarForm';
import { MasarDropzone, MasarInput, MasarNumericInput, MasarTextarea } from './MasarInputs';
import { MasarBadge, MasarButton, MasarCard, MasarNotice } from './MasarPrimitives';
import type { TableColumn } from './types';

function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  toneClass: string;
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (!password) return { score: 0, label: 'أدخل كلمة مرور جديدة للتقييم', toneClass: 'bg-divider' };
  if (score <= 1) return { score: 1, label: 'ضعيفة — أضف أرقاماً وحروفاً كبيرة', toneClass: 'bg-[#B91C1C]' };
  if (score === 2) return { score: 2, label: 'متوسطة — يفضل إضافة رمز خاص', toneClass: 'bg-[#B45309]' };
  if (score === 3) return { score: 3, label: 'جيدة ومقبولة مؤسسياً', toneClass: 'bg-[#003B8E]' };
  return { score: 4, label: 'قوية جداً — متوافقة مع سياسة الأمان', toneClass: 'bg-[#0C8B51]' };
}

export function MasarProfileOverviewCard({
  profile,
  nationalCap,
}: {
  profile: UserProfileRecord;
  nationalCap: number;
}) {
  const isAcademic = profile.role === 'coordinator' || profile.role === 'faculty';
  const totalLoad = profile.localActiveCount + profile.externalActiveCount;
  const roleLabel =
    profile.role === 'coordinator'
      ? 'منسق الدراسات العليا'
      : profile.role === 'faculty'
        ? 'عضو هيئة تدريس'
        : 'طالب دراسات عليا';

  return (
    <MasarCard chamfer="lg" innerClassName="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-divider pb-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[3px] bg-primary font-title text-headline-md font-bold text-on-primary">
            {getArabicMonogram(profile.fullName)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-title-md font-semibold text-on-surface">{profile.fullName}</h2>
              <MasarBadge tone="info">{roleLabel}</MasarBadge>
            </div>
            <p className="text-body-sm text-on-surface-muted">
              {profile.rankOrSemester} · {profile.departmentOrTrack}
            </p>
            <p dir="ltr" className="text-end font-mono text-mono-sm text-primary">
              {profile.email}
            </p>
          </div>
        </div>

        <a
          href={buildWhatsAppUrl(profile.phone, `السلام عليكم ${profile.fullName}`)}
          target="_blank"
          rel="noreferrer"
        >
          <MasarButton
            variant="whatsapp"
            size="sm"
            leadingIcon={<MessageCircle className="h-4 w-4" strokeWidth={1.6} />}
          >
            معاينة رابط واتساب
          </MasarButton>
        </a>
      </div>

      {isAcademic ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-label-md font-semibold text-on-surface">
              النصاب الوطني للإشراف (السقف {nationalCap})
            </span>
            <MasarBadge tone={totalLoad >= nationalCap ? 'full-cap' : 'available'}>
              <span className="font-mono tabular-nums">{totalLoad}/{nationalCap}</span>
            </MasarBadge>
          </div>
          <MasarQuotaBar
            localCount={profile.localActiveCount}
            externalCount={profile.externalActiveCount}
            maxQuota={nationalCap}
            showLegend
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-divider bg-surface-subtle px-4 py-3">
          <div>
            <p className="text-label-sm text-on-surface-muted">رقم القيد الجامعي</p>
            <p dir="ltr" className="font-mono text-title-sm font-semibold text-primary tabular-nums">
              {profile.registrationNumber ?? 'ZU-SE-2024'}
            </p>
          </div>
          <div>
            <p className="text-label-sm text-on-surface-muted">المعدل التراكمي</p>
            <p className="font-mono text-title-sm font-semibold text-[#0C8B51] tabular-nums">
              {profile.gpa?.toFixed(2) ?? '3.85'} / 4.00
            </p>
          </div>
        </div>
      )}
    </MasarCard>
  );
}

export interface MasarPersonalInfoFormProps {
  profile: UserProfileRecord;
  nationalCap: number;
  isSaving: boolean;
  onSave: (payload: {
    fullName: string;
    email: string;
    phone: string;
    bio: string;
    specializations: string[];
    externalActiveCount: number;
    externalUniversities: string[];
  }) => Promise<void>;
}

export function MasarPersonalInfoForm({
  profile,
  nationalCap,
  isSaving,
  onSave,
}: MasarPersonalInfoFormProps) {
  const isAcademic = profile.role === 'coordinator' || profile.role === 'faculty';
  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [tags, setTags] = useState<string[]>(profile.specializations);
  const [externalCount, setExternalCount] = useState(profile.externalActiveCount);
  const [externalUnis, setExternalUnis] = useState<string[]>(profile.externalUniversities);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const projectedTotal = profile.localActiveCount + externalCount;
  const isOverCap = isAcademic && projectedTotal > nationalCap;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    setFieldErrors({});
    if (isAcademic && (tags.length < 3 || tags.length > 5)) {
      const msg = 'يرجى إدخال من 3 إلى 5 وسوم تخصصية دقيقة لتفعيل المطابقة الذكية.';
      setFieldErrors({ specializations: msg });
      setErrorMsg(msg);
      return;
    }
    const parsed = updateProfileInputSchema.safeParse({
      fullName,
      email,
      phone,
      bio,
      specializations: isAcademic ? tags : undefined,
      externalActiveCount: isAcademic ? externalCount : undefined,
      externalUniversities: isAcademic ? externalUnis : undefined,
    });
    if (!parsed.success) {
      const formatted = formatZodErrorToArabic(parsed.error);
      setFieldErrors(formatted.fieldErrors);
      setErrorMsg(formatted.message);
      return;
    }
    try {
      await onSave({
        fullName: parsed.data.fullName ?? fullName,
        email: parsed.data.email ?? email,
        phone: parsed.data.phone ?? phone,
        bio: parsed.data.bio ?? bio,
        specializations: tags,
        externalActiveCount: externalCount,
        externalUniversities: externalUnis,
      });
      setFeedback('تم حفظ البيانات الشخصية والأكاديمية في السجل الجامعي بنجاح.');
    } catch (err) {
      if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
      setErrorMsg(extractArabicErrorMessage(err, 'تعذر حفظ التعديلات.'));
    }
  };

  return (
    <MasarCard chamfer="lg">
      <MasarForm onSubmit={handleSubmit} showRequiredLegend errorCount={Object.keys(fieldErrors).length} className="space-y-4">
        <div className="border-b border-divider pb-3">
          <h3 className="font-headline text-headline-md text-on-surface">البيانات الشخصية والأكاديمية</h3>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MasarInput
            label="الاسم الكامل"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            error={fieldErrors.fullName}
          />
          <MasarInput
            type="email"
            label="البريد الإلكتروني الجامعي"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
            className="text-end font-mono"
            error={fieldErrors.email}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MasarInput
            label="رقم الهاتف / واتساب"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            dir="ltr"
            className="text-end font-mono tabular-nums"
            placeholder="+21891XXXXXXX"
            error={fieldErrors.phone ?? fieldErrors.whatsapp}
          />
          {isAcademic && (
            <MasarNumericInput
              label="الإشراف الخارجي بالجامعات الأخرى"
              value={externalCount}
              onChange={setExternalCount}
              min={0}
              max={nationalCap}
              suffix="طالب"
              error={fieldErrors.externalActiveCount ?? (isOverCap ? `تجاوز السقف الوطني ${nationalCap}/${nationalCap}` : undefined)}
            />
          )}
        </div>

        {isAcademic && (
          <>
            <ChamferedTagInput
              label="وسوم التخصص البحثي (3 إلى 5 وسوم)"
              required
              value={tags}
              onChange={setTags}
              minTags={3}
              maxTags={5}
              placeholder="أضف وسماً تخصصياً (مثال: الحوسبة السحابية)"
              error={fieldErrors.specializations}
            />

            <ChamferedTagInput
              label="الجامعات الخارجية المشرف بها"
              value={externalUnis}
              onChange={setExternalUnis}
              maxTags={6}
              placeholder="جامعة طرابلس، جامعة صبراتة"
            />
          </>
        )}

        <MasarTextarea
          label="نبذة مختصرة (اختياري)"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="الاهتمامات البحثية ومعلومات التواصل الإضافية..."
        />

        {errorMsg && <MasarNotice tone="full-cap">{errorMsg}</MasarNotice>}
        {feedback && (
          <MasarNotice tone="available" icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />}>
            {feedback}
          </MasarNotice>
        )}

        <MasarButton
          type="submit"
          disabled={isSaving || isOverCap}
          leadingIcon={<Save className="h-4 w-4" strokeWidth={1.6} />}
        >
          {isSaving ? 'جاري الحفظ...' : 'حفظ البيانات الشخصية'}
        </MasarButton>
      </MasarForm>
    </MasarCard>
  );
}

export function MasarPasswordSecurityCard({
  isPending,
  onChangePassword,
}: {
  isPending: boolean;
  onChangePassword: (payload: { currentPassword: string; newPassword: string }) => Promise<void>;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const strength = evaluatePasswordStrength(newPassword);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    setFieldErrors({});
    const parsed = changePasswordInputSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      const formatted = formatZodErrorToArabic(parsed.error);
      setFieldErrors(formatted.fieldErrors);
      setErrorMsg(formatted.message);
      return;
    }
    if (newPassword !== confirmPassword) {
      const msg = 'كلمة المرور الجديدة وتأكيدها غير متطابقتين.';
      setFieldErrors({ confirmPassword: msg });
      setErrorMsg(msg);
      return;
    }
    try {
      await onChangePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback('تم تغيير كلمة المرور وتوثيق العملية في سجل الأمان.');
    } catch (err) {
      if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
      setErrorMsg(extractArabicErrorMessage(err, 'تعذر تغيير كلمة المرور.'));
    }
  };

  return (
    <MasarCard chamfer="lg">
      <MasarForm onSubmit={handleSubmit} showRequiredLegend errorCount={Object.keys(fieldErrors).length} className="space-y-4">
        <div className="flex items-center justify-between border-b border-divider pb-3">
          <h3 className="font-headline text-headline-md text-on-surface">الأمان وكلمة المرور</h3>
          <MasarBadge tone="info">حماية الحساب الجامعي</MasarBadge>
        </div>

        <MasarInput
          type={showPass ? 'text' : 'password'}
          label="كلمة المرور الحالية"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          leadingIcon={<KeyRound className="h-4 w-4" strokeWidth={1.6} />}
          error={fieldErrors.currentPassword}
          trailingAction={
            <button
              type="button"
              onClick={() => setShowPass((s) => !s)}
              aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MasarInput
            type={showPass ? 'text' : 'password'}
            label="كلمة المرور الجديدة"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            error={fieldErrors.newPassword}
          />
          <MasarInput
            type={showPass ? 'text' : 'password'}
            label="تأكيد كلمة المرور الجديدة"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={fieldErrors.confirmPassword}
          />
        </div>

        <div className="space-y-1.5">
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={cn(
                  'block h-2 rounded-[3px] transition-colors',
                  strength.score >= step ? strength.toneClass : 'bg-surface-subtle border border-divider'
                )}
              />
            ))}
          </div>
          <p className="text-label-sm text-on-surface-muted">{strength.label}</p>
        </div>

        {errorMsg && <MasarNotice tone="full-cap">{errorMsg}</MasarNotice>}
        {feedback && (
          <MasarNotice tone="available" icon={<ShieldCheck className="h-4 w-4" strokeWidth={1.6} />}>
            {feedback}
          </MasarNotice>
        )}

        <MasarButton
          type="submit"
          disabled={isPending}
          leadingIcon={<KeyRound className="h-4 w-4" strokeWidth={1.6} />}
        >
          {isPending ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
        </MasarButton>
      </MasarForm>
    </MasarCard>
  );
}

export function MasarPersonalDocumentsCard({
  documents,
  onUploadFile,
  onDeleteDocument,
}: {
  documents: PersonalDocument[];
  onUploadFile: (file: File) => void;
  onDeleteDocument: (docId: string) => void;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const pagedDocs = documents.slice((page - 1) * pageSize, page * pageSize);

  const columns: TableColumn<PersonalDocument>[] = [
    {
      key: 'title',
      header: 'المستند',
      render: (doc) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
          <div className="min-w-0">
            <p className="font-medium text-on-surface">{doc.title}</p>
            <p dir="ltr" className="text-end font-mono text-label-sm text-on-surface-muted">
              {doc.fileName}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'التصنيف',
      render: (doc) => (
        <span className="text-body-sm text-on-surface-muted">
          {doc.category}
          {doc.formCode ? ` · ${doc.formCode}` : ''}
        </span>
      ),
    },
    {
      key: 'size',
      header: 'الحجم',
      render: (doc) => <span className="font-mono text-mono-sm tabular-nums">{doc.sizeLabel}</span>,
    },
    {
      key: 'actions',
      header: 'إجراء',
      align: 'end',
      render: (doc) => (
        <MasarButton
          variant="ghost"
          size="sm"
          onClick={() => onDeleteDocument(doc.id)}
          aria-label={`حذف ${doc.title}`}
          leadingIcon={<Trash2 className="h-4 w-4 text-[#B91C1C]" strokeWidth={1.6} />}
        >
          حذف
        </MasarButton>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <MasarCard chamfer="lg" innerClassName="space-y-4">
        <div className="border-b border-divider pb-3">
          <h3 className="font-headline text-headline-md text-on-surface">ملفاتي ومستنداتي الأكاديمية</h3>
        </div>
        <MasarDropzone
          compact
          accept=".pdf,.docx,.doc,.png,.jpg"
          helperText="رفع ملف شخصي أو نموذج رسمي موقّع (PDF / DOCX)"
          onFileSelect={onUploadFile}
        />
      </MasarCard>

      <MasarDataTable
        columns={columns}
        data={pagedDocs}
        getRowId={(doc) => doc.id}
        page={page}
        pageSize={pageSize}
        totalCount={documents.length}
        onPageChange={setPage}
        emptyMessage="لا توجد مستندات شخصية محفوظة بعد."
      />
    </div>
  );
}

export function MasarDisplayPreferencesCard({
  fontScale,
  preferences,
  onFontScaleChange,
  onTogglePreference,
}: {
  fontScale: FontScale;
  preferences?: UserPreferences;
  onFontScaleChange: (scale: FontScale) => void;
  onTogglePreference: (key: 'emailAlerts' | 'whatsappAlerts' | 'deadlineReminders', val: boolean) => void;
}) {
  const rows: ReadonlyArray<{
    key: 'emailAlerts' | 'whatsappAlerts' | 'deadlineReminders';
    title: string;
    desc: string;
  }> = [
    { key: 'emailAlerts', title: 'تنبيهات البريد الجامعي', desc: 'استلام إشعارات اللجان والنماذج على بريد @zu.edu.ly' },
    { key: 'whatsappAlerts', title: 'إشعارات واتساب العاجلة', desc: 'تذكير فوري بمواعيد المناقشات وإدخال نموذج 10' },
    { key: 'deadlineReminders', title: 'تنبيهات المهل القانونية (30 يوماً)', desc: 'تنبيه مبكر قبل انتهاء مهلة نموذج 23 أو تجميد نموذج 6' },
  ];

  return (
    <MasarCard chamfer="lg" innerClassName="space-y-5">
      <div className="border-b border-divider pb-3">
        <h3 className="font-headline text-headline-md text-on-surface">تفضيلات العرض وإمكانية الوصول</h3>
      </div>

      <div className="space-y-2.5">
        <p className="text-title-sm text-on-surface">حجم الخط الافتراضي لكافة صفحات المنصة</p>
        <p className="text-body-sm text-on-surface-muted">
          مُصمم لراحة القراءة لأعضاء هيئة التدريس ويُحفظ تلقائياً لحسابك عبر جميع الجلسات.
        </p>
        <MasarFontSizeControl value={fontScale} onChange={onFontScaleChange} />
      </div>

      <div className="space-y-3 border-t border-divider pt-4">
        <p className="text-title-sm text-on-surface">تفضيلات الإشعارات والتنبيهات</p>
        {rows.map((row) => {
          const checked = preferences ? preferences[row.key] : true;
          return (
            <div
              key={row.key}
              className="flex items-center justify-between gap-3 border border-divider bg-surface-subtle px-4 py-3 masar-chamfer-sm"
            >
              <div className="min-w-0">
                <p className="text-label-lg font-medium text-on-surface">{row.title}</p>
                <p className="text-body-sm text-on-surface-muted">{row.desc}</p>
              </div>
              <Switch.Root
                checked={checked}
                onCheckedChange={(val) => onTogglePreference(row.key, val)}
                aria-label={row.title}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border p-0.5 transition-colors',
                  checked ? 'justify-end bg-primary' : 'justify-start bg-[#CBD5E1]'
                )}
              >
                <Switch.Thumb className="block h-4 w-4 rounded-full bg-[#FFFFFF] transition-all" />
              </Switch.Root>
            </div>
          );
        })}
      </div>
    </MasarCard>
  );
}

export type ProfileSectionKey = 'info' | 'documents' | 'security' | 'preferences';

const PROFILE_TABS: ReadonlyArray<{ key: ProfileSectionKey; label: string }> = [
  { key: 'info', label: 'البيانات الشخصية والأكاديمية' },
  { key: 'documents', label: 'ملفاتي ومستنداتي' },
  { key: 'security', label: 'الأمان وكلمة المرور' },
  { key: 'preferences', label: 'تفضيلات العرض والخط' },
];

export function MasarProfileSectionTabs({
  activeTab,
  onChange,
}: {
  activeTab: ProfileSectionKey;
  onChange: (tab: ProfileSectionKey) => void;
}) {
  return (
    <div className="bg-[#D4D8DF] p-px masar-chamfer-md">
      <div
        role="tablist"
        aria-label="أقسام الملف الشخصي"
        className="flex flex-wrap gap-1.5 bg-[#FFFFFF] p-2 masar-chamfer-md"
      >
        {PROFILE_TABS.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.key)}
              className={cn(
                'min-h-[44px] flex-1 basis-[150px] px-3.5 py-2 text-center text-label-lg masar-chamfer-sm transition-colors duration-[120ms]',
                active
                  ? 'masar-btn-primary bg-[#003B8E] font-semibold text-white'
                  : 'bg-surface-subtle text-on-surface hover:bg-surface-hover'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
