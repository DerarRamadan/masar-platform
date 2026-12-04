import { useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, Plus, Save, X } from 'lucide-react';
import {
  MasarBadge,
  MasarButton,
  MasarCard,
  MasarInput,
  MasarNumericInput,
  MasarPageHeader,
  MasarQuotaBar,
  MasarTextarea,
} from '@/components/masar';
import { getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import { useFacultyProfile, useUpdateFacultySelfProfile } from '@/hooks/queries/useMasarQueries';
import { buildWhatsAppUrl, getArabicMonogram } from '@/lib/utils';

const ACTIVE_FACULTY_ID = 'fac-05';

export function FacultySelfProfilePage() {
  const { data: faculty, isPending } = useFacultyProfile(ACTIVE_FACULTY_ID);
  const updateProfile = useUpdateFacultySelfProfile();

  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [externalCount, setExternalCount] = useState(0);
  const [externalUnis, setExternalUnis] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!faculty) return;
    setTags(faculty.specializations);
    setPhone(faculty.phone);
    setBio(faculty.bio ?? '');
    setExternalCount(faculty.externalActiveCount);
    setExternalUnis(faculty.externalUniversities.join('، '));
  }, [faculty]);

  if (isPending || !faculty) {
    return <MasarCard chamfer="md"><p className="py-10 text-center text-body-sm text-on-surface-muted">جاري تحميل ملفك الأكاديمي...</p></MasarCard>;
  }

  const projectedTotal = faculty.localActiveCount + externalCount;
  const isOverCap = projectedTotal > NATIONAL_SUPERVISION_CAP;

  const handleAddTag = () => {
    const trimmed = newTag.trim();
    if (!trimmed || tags.length >= 5 || tags.includes(trimmed)) return;
    setTags((prev) => [...prev, trimmed]);
    setNewTag('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    if (tags.length < 3 || tags.length > 5) {
      setErrorMsg('يرجى إدخال من 3 إلى 5 وسوم تخصصية دقيقة لتفعيل المطابقة الذكية.');
      return;
    }
    const universities = externalUnis.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
    updateProfile.mutate(
      { facultyId: faculty.id, specializations: tags, phone: phone.trim(), bio: bio.trim(), externalActiveCount: externalCount, externalUniversities: universities },
      {
        onSuccess: () => setFeedback('تم حفظ تحديثات ملفك الأكاديمي ونصاب الإشراف الوطني بنجاح.'),
        onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ الملف الأكاديمي.'),
      },
    );
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="ملف عضو هيئة التدريس"
        title="تحديث الملف الأكاديمي والنصاب الوطني"
        subtitle="حدّث تخصصاتك الدقيقة ورقم الواتساب وعدد طلابك بالجامعات الأخرى وفق السقف الوطني 7/7"
        actions={
          <a href={buildWhatsAppUrl(phone || faculty.phone, `السلام عليكم ${faculty.fullName}`)} target="_blank" rel="noreferrer">
            <MasarButton variant="whatsapp" leadingIcon={<MessageCircle className="h-4 w-4" strokeWidth={1.6} />}>معاينة رابط واتساب</MasarButton>
          </a>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard chamfer="lg" className="lg:col-span-5">
          <div className="flex items-center gap-3 pb-4 border-b border-divider">
            <span className="flex h-12 w-12 items-center justify-center bg-active-bg font-headline text-headline-md text-primary masar-chamfer-sm">{getArabicMonogram(faculty.fullName)}</span>
            <div>
              <h2 className="text-title-md text-on-surface">{faculty.fullName}</h2>
              <p className="text-body-sm text-on-surface-muted">{faculty.rank} · {faculty.department}</p>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label-md font-semibold text-on-surface">النصاب الوطني الحالي</span>
              <MasarBadge tone={getFacultyTotalLoad(faculty) >= 7 ? 'full-cap' : 'available'}>{projectedTotal}/{NATIONAL_SUPERVISION_CAP}</MasarBadge>
            </div>
            <MasarQuotaBar localCount={faculty.localActiveCount} externalCount={externalCount} maxQuota={NATIONAL_SUPERVISION_CAP} showLegend />
            <p className="text-body-sm text-on-surface-muted">الإشراف الداخلي بجامعة الزاوية (<span className="font-mono tabular-nums">{faculty.localActiveCount}</span>) + الإشراف الخارجي (<span className="font-mono tabular-nums">{externalCount}</span>) لا يتجاوز السقف الوطني 7 طلاب.</p>
          </div>
        </MasarCard>

        <MasarCard chamfer="lg" className="lg:col-span-7">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <label className="text-label-md font-semibold text-on-surface">وسوم التخصص البحثي (3 إلى 5 وسوم)</label>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1.5 border border-border bg-active-bg px-2.5 py-1 text-label-md text-primary masar-chamfer-xs">
                    {tag}
                    <button type="button" onClick={() => setTags((p) => p.filter((t) => t !== tag))} aria-label={`حذف ${tag}`} className="text-on-surface-muted hover:text-status-full-cap"><X className="h-3.5 w-3.5" strokeWidth={1.6} /></button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <MasarInput value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="أضف وسماً تخصصياً (مثال: الحوسبة السحابية)" className="flex-1" />
                <MasarButton type="button" variant="secondary" onClick={handleAddTag} disabled={tags.length >= 5} leadingIcon={<Plus className="h-4 w-4" strokeWidth={1.6} />}>إضافة</MasarButton>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <MasarInput label="رقم واتساب للتواصل الأكاديمي" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="091XXXXXXX" />
              <MasarNumericInput label="عدد طلاب الإشراف بالجامعات الأخرى" value={externalCount} onChange={setExternalCount} min={0} max={NATIONAL_SUPERVISION_CAP} suffix="طالب" error={isOverCap ? 'تجاوز السقف الوطني 7/7' : undefined} />
            </div>
            <MasarInput label="الجامعات الخارجية المشرف بها (مفصولة بفاصلة)" value={externalUnis} onChange={(e) => setExternalUnis(e.target.value)} placeholder="جامعة طرابلس، جامعة صبراتة" />
            <MasarTextarea label="نبذة بحثية مختصرة (اختياري)" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="اهتماماتك البحثية والمجالات المفتوحة لطلبة الماجستير..." />
            {errorMsg && <p className="text-body-sm font-medium text-status-full-cap">{errorMsg}</p>}
            {feedback && <p className="inline-flex items-center gap-1.5 text-body-sm font-medium text-status-available"><CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />{feedback}</p>}
            <MasarButton type="submit" disabled={updateProfile.isPending || isOverCap} leadingIcon={<Save className="h-4 w-4" strokeWidth={1.6} />}>
              {updateProfile.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات في السجل'}
            </MasarButton>
          </form>
        </MasarCard>
      </div>
    </div>
  );
}

export default FacultySelfProfilePage;
