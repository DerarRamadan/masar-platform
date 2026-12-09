import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, FileCheck2, Users } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarChecklist, MasarDropzone,
  MasarMetricStrip, MasarNotice, MasarPageHeader, MasarStageLockBanner, type ChecklistItem, type MasarMetricItem,
} from '@/components/masar';
import {
  useAddThesisVersion, useCommittees, useFacultyList, useRooms, useScheduleSlots,
  useThesesList, useThesisVersions,
} from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage } from '@/lib/apiErrors';
import { formatArabicDate } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

export function StudentDefensePage() {
  const activeStudentId = useUiStore((s) => s.activeStudentId);
  const { data: theses = [] } = useThesesList();
  const { data: slots = [] } = useScheduleSlots();
  const { data: rooms = [] } = useRooms();
  const { data: committees = [] } = useCommittees();
  const { data: faculty = [] } = useFacultyList();
  const addVersion = useAddThesisVersion();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const thesis = useMemo(
    () =>
      theses.find((t) => t.studentId === activeStudentId && t.defenseSlotId) ??
      theses.find((t) => t.studentId === activeStudentId) ??
      theses.find((t) => t.defenseSlotId) ??
      theses[0],
    [theses, activeStudentId]
  );

  const slot = useMemo(
    () => slots.find((s) => s.id === thesis?.defenseSlotId || s.thesisId === thesis?.id),
    [slots, thesis]
  );
  const room = useMemo(() => rooms.find((r) => r.id === slot?.roomId), [rooms, slot]);
  const committee = useMemo(
    () => committees.find((c) => c.id === thesis?.committeeId || c.thesisId === thesis?.id),
    [committees, thesis]
  );
  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);

  const checklistItems = useMemo<ChecklistItem[]>(
    () => (thesis?.revisionChecklist ?? []).map((item) => ({ id: item.id, label: item.label, checked: item.done, required: true })),
    [thesis]
  );

  const { data: versions = [] } = useThesisVersions(thesis?.id);
  const latestVersion = versions[versions.length - 1] ?? null;

  const handlePdfSelect = (file: File) => {
    if (!thesis) return;
    setUploadError(null); setUploadNotice(null);
    addVersion.mutate(
      { thesisId: thesis.id, fileName: file.name, fileSizeBytes: Math.max(1024, file.size), storageType: 'upload', fileUrl: `/uploads/${encodeURIComponent(file.name)}` },
      {
        onSuccess: (created) => setUploadNotice(`تم حفظ النسخة النهائية v${created.versionNumber} (${created.fileName}) في قاعدة البيانات.`),
        onError: (err) => setUploadError(extractArabicErrorMessage(err, 'تعذر حفظ النسخة النهائية للرسالة.')),
      },
    );
  };

  const chair = committee ? facultyMap.get(committee.chairId) : undefined;
  const supervisor = committee ? facultyMap.get(committee.supervisorId) : undefined;
  const internalExaminer = committee ? facultyMap.get(committee.internalExaminerId) : undefined;

  const metrics: MasarMetricItem[] = [
    { id: 'room', label: 'القاعة المؤكدة', value: room?.name ?? 'قيد التحديد', hint: room?.building ?? 'كلية تقنية المعلومات', tone: 'primary' },
    { id: 'date', label: 'تاريخ المناقشة', value: slot ? formatArabicDate(slot.date) : 'غير محدد', hint: slot?.status === 'confirmed' ? 'موعد مؤكد' : 'مقترح', tone: 'available' },
    { id: 'time', label: 'الفترة الزمنية', value: slot ? `${slot.startTime} – ${slot.endTime}` : '—', hint: 'توقيت جامعة الزاوية', tone: 'default' },
  ];

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow="الجدولة والمناقشات · متابعة الطالب"
        title="متابعة المناقشة والتعديلات النهائية"
        subtitle={thesis ? `${thesis.code} — ${thesis.title}` : 'متابعة موعد المناقشة وقائمة تعديلات النماذج 21 و 22 و 25.'}
        actions={thesis && <Link to={`/supervision/theses/${thesis.id}`}><MasarButton variant="secondary" leadingIcon={<FileCheck2 className="h-4 w-4" strokeWidth={1.6} />}>تفاصيل الرسالة</MasarButton></Link>}
      />

      <MasarMetricStrip items={metrics} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard className="lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-divider pb-3">
              <h2 className="flex items-center gap-2 font-title text-title-md font-semibold text-on-surface">
                <Users className="h-4 w-4 text-primary" strokeWidth={1.6} />
                <span>أعضاء لجنة المناقشة</span>
              </h2>
              <MasarBadge tone={committee?.form17Status === 'approved' ? 'available' : 'near-cap'}>
                {committee?.form17Status === 'approved' ? 'لجنة معتمدة' : 'قيد الاعتماد'}
              </MasarBadge>
            </div>
            {committee ? (
              <dl className="divide-y divide-divider text-body-sm">
                <div className="py-2.5"><dt className="text-label-sm text-on-surface-muted">رئيس اللجنة</dt><dd className="font-medium text-on-surface">{chair?.fullName ?? committee.chairId}</dd></div>
                <div className="py-2.5"><dt className="text-label-sm text-on-surface-muted">المشرف العلمي</dt><dd className="font-medium text-on-surface">{supervisor?.fullName ?? committee.supervisorId}</dd></div>
                <div className="py-2.5"><dt className="text-label-sm text-on-surface-muted">الممتحن الداخلي</dt><dd className="font-medium text-on-surface">{internalExaminer?.fullName ?? committee.internalExaminerId}</dd></div>
                <div className="py-2.5"><dt className="text-label-sm text-on-surface-muted">الممتحن الخارجي</dt><dd className="font-medium text-on-surface">{committee.externalExaminerName} — {committee.externalExaminerUniversity}</dd></div>
              </dl>
            ) : (
              <p className="text-body-sm text-on-surface-muted">لم يتم تشكيل لجنة المناقشة لهذه الرسالة بعد.</p>
            )}
          </div>
        </MasarCard>

        <div className="space-y-6 lg:col-span-7">
          <MasarChecklist
            title="قائمة مراجعة التعديلات النهائية (النماذج 21 / 22 / 25)"
            items={checklistItems}
            disabled
            onToggle={() => undefined}
          />

          <MasarCard chamfer="md">
            <div className="space-y-3">
              {thesis && thesis.stage !== 'defense_scheduled_form17' && thesis.stage !== 'completed_form25' && (
                <MasarStageLockBanner reason="رفع النسخة النهائية المجلدة يتاح بعد اعتماد لجنة المناقشة وجدولة الجلسة (نموذج 17)." />
              )}
              <MasarDropzone
                label="رفع النسخة النهائية المجلدة للرسالة (PDF)" accept=".pdf" allowedTypes={['.pdf']}
                disabled={!thesis || (thesis.stage !== 'defense_scheduled_form17' && thesis.stage !== 'completed_form25')}
                helperText="اسحب ملف النسخة النهائية المجلدة (PDF) هنا أو انقر لاختياره لحفظه في قاعدة البيانات"
                selectedFileName={latestVersion?.fileName ?? null}
                selectedFileSize={latestVersion ? `${Math.max(1, Math.round(latestVersion.fileSizeBytes / 1024))} KB · v${latestVersion.versionNumber}` : undefined}
                onFileSelect={handlePdfSelect} onClear={() => setUploadNotice(null)}
              />
              {uploadError && <MasarNotice tone="full-cap">{uploadError}</MasarNotice>}
              {(uploadNotice || latestVersion) && (
                <MasarNotice tone="available" icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />}>
                  {uploadNotice ?? `النسخة المحفوظة حالياً: v${latestVersion?.versionNumber} (${latestVersion?.fileName}) — جاهزة للاعتماد في نموذج 25.`}
                </MasarNotice>
              )}
            </div>
          </MasarCard>
        </div>
      </div>
    </div>
  );
}

export default StudentDefensePage;
