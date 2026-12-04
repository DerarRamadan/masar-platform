import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Building2, CalendarCheck2, CheckCircle2, Clock, FileCheck2, Users } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarChecklist,
  MasarDropzone, MasarPageHeader, MasarStatCard, type ChecklistItem,
} from '@/components/masar';
import {
  useCommittees, useFacultyList, useRooms,
  useScheduleSlots, useThesesList, useToggleChecklistItem,
} from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

export function StudentDefensePage() {
  const activeStudentId = useUiStore((s) => s.activeStudentId);
  const { data: theses = [] } = useThesesList();
  const { data: slots = [] } = useScheduleSlots();
  const { data: rooms = [] } = useRooms();
  const { data: committees = [] } = useCommittees();
  const { data: faculty = [] } = useFacultyList();
  const toggleChecklist = useToggleChecklistItem();

  const [boundPdf, setBoundPdf] = useState<{ name: string; sizeLabel: string } | null>(null);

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
    () =>
      (thesis?.revisionChecklist ?? []).map((item) => ({
        id: item.id,
        label: item.label,
        checked: item.done,
        required: true,
      })),
    [thesis]
  );

  const handlePdfSelect = (file: File) => {
    const kb = Math.max(1, Math.round(file.size / 1024));
    setBoundPdf({ name: file.name, sizeLabel: `${kb} KB` });
  };

  const chair = committee ? facultyMap.get(committee.chairId) : undefined;
  const supervisor = committee ? facultyMap.get(committee.supervisorId) : undefined;
  const internalExaminer = committee ? facultyMap.get(committee.internalExaminerId) : undefined;

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="الجدولة والمناقشات · متابعة الطالب"
        title="متابعة المناقشة والتعديلات النهائية"
        subtitle={thesis ? `${thesis.code} — ${thesis.title}` : 'متابعة موعد المناقشة وقائمة تعديلات النماذج 21 و 22 و 25.'}
        actions={
          thesis && (
            <Link to={`/theses/${thesis.id}`}>
              <MasarButton variant="secondary" leadingIcon={<FileCheck2 className="h-4 w-4" strokeWidth={1.6} />}>
                تفاصيل الرسالة
              </MasarButton>
            </Link>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MasarStatCard label="القاعة المؤكدة" value={room?.name ?? 'قيد التحديد'} hint={room?.building ?? 'كلية تقنية المعلومات'} icon={<Building2 className="h-4 w-4" strokeWidth={1.6} />} tone="primary" />
        <MasarStatCard label="تاريخ المناقشة" value={slot ? formatArabicDate(slot.date) : 'غير محدد'} hint={slot?.status === 'confirmed' ? 'موعد مؤكد رسمياً' : 'موعد مقترح'} icon={<CalendarCheck2 className="h-4 w-4" strokeWidth={1.6} />} tone="available" />
        <MasarStatCard label="الفترة الزمنية" value={slot ? `${slot.startTime} – ${slot.endTime}` : '—'} hint="التوقيت المحلي — جامعة الزاوية" icon={<Clock className="h-4 w-4" strokeWidth={1.6} />} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <MasarCard className="lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-divider pb-3">
              <h2 className="flex items-center gap-2 font-headline text-title-md text-on-surface">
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
            disabled={!thesis || toggleChecklist.isPending}
            onToggle={(itemId) => thesis && toggleChecklist.mutate({ thesisId: thesis.id, itemId })}
          />

          <MasarCard chamfer="md">
            <div className="space-y-3">
              <MasarDropzone
                label="رفع النسخة النهائية المجلدة للرسالة (PDF)"
                accept=".pdf"
                helperText="اسحب ملف النسخة النهائية المجلدة (PDF) هنا أو انقر لاختياره من جهازك"
                selectedFileName={boundPdf?.name ?? null}
                selectedFileSize={boundPdf?.sizeLabel}
                onFileSelect={handlePdfSelect}
                onClear={() => setBoundPdf(null)}
              />
              {boundPdf && (
                <div className="flex items-center gap-2 bg-active-bg px-3 py-2 text-body-sm text-primary masar-chamfer-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                  <span>تم إرفاق النسخة النهائية وجاهزة للاعتماد في نموذج 25.</span>
                </div>
              )}
            </div>
          </MasarCard>
        </div>
      </div>
    </div>
  );
}

export default StudentDefensePage;
