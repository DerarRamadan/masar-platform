import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CalendarPlus, Cpu, RotateCcw, Users } from 'lucide-react';
import {
  MasarAsyncJobBanner, MasarBadge, MasarButton, MasarCard, MasarDataTable, MasarDatePicker,
  MasarManualSessionModal, MasarMetricStrip, MasarPageHeader, MasarSelect, MasarTimeRange,
  type AsyncJobState, type MasarMetricItem, type SelectOption, type TableColumn,
} from '@/components/masar';
import type { DefenseScheduleSlot } from '@/domain/schemas';
import {
  useAsyncJobPolling, useCommittees, useRooms, useScheduleSlots, useStartAsyncJob, useStudentsList, useThesesList,
} from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';

export function SchedulingStudioPage() {
  const { data: slots = [] } = useScheduleSlots();
  const { data: rooms = [] } = useRooms();
  const { data: theses = [] } = useThesesList();
  const { data: students = [] } = useStudentsList();
  const { data: committees = [] } = useCommittees();
  const startJob = useStartAsyncJob();
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const { data: polledJob } = useAsyncJobPolling(activeJobId);
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string | null>(null);
  const [startFilter, setStartFilter] = useState<string>('');
  const [endFilter, setEndFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const roomMap = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const thesisMap = useMemo(() => new Map(theses.map((t) => [t.id, t])), [theses]);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const roomOptions = useMemo<SelectOption[]>(
    () => [
      { value: 'all', label: `جميع قاعات تقنية المعلومات (${rooms.length})` },
      ...rooms.map((r) => ({ value: r.id, label: r.name, description: `${r.building} · السعة ${r.capacity}` })),
    ],
    [rooms]
  );

  const filteredSlots = useMemo(
    () =>
      slots.filter((slot) => {
        if (roomFilter !== 'all' && slot.roomId !== roomFilter) return false;
        if (dateFilter && slot.date.slice(0, 10) !== dateFilter) return false;
        if (startFilter && slot.startTime < startFilter) return false;
        if (endFilter && slot.endTime > endFilter) return false;
        return true;
      }),
    [slots, roomFilter, dateFilter, startFilter, endFilter]
  );

  const paginatedSlots = useMemo(() => filteredSlots.slice((page - 1) * pageSize, page * pageSize), [filteredSlots, page, pageSize]);

  const jobBannerState: AsyncJobState | null = polledJob
    ? {
        id: polledJob.jobId, status: polledJob.status, label: 'تحسين جدول المناقشات الذكي (OR-Tools CP-SAT)',
        algorithm: 'OR-Tools CP-SAT', progressPercent: polledJob.progress,
        detail: polledJob.resultSummary ?? polledJob.stepLabel, updatedAt: polledJob.updatedAt,
      }
    : null;

  const handleRunOptimization = () => {
    startJob.mutate({ type: 'ortools_schedule' }, { onSuccess: (job) => setActiveJobId(job.jobId) });
  };

  const resetFilters = () => {
    setRoomFilter('all'); setDateFilter(null); setStartFilter(''); setEndFilter(''); setPage(1);
  };

  const columns: TableColumn<DefenseScheduleSlot>[] = [
    {
      key: 'thesis', header: 'الرسالة والطالب',
      render: (row) => {
        const thesis = thesisMap.get(row.thesisId);
        const student = thesis ? studentMap.get(thesis.studentId) : undefined;
        return (
          <div className="min-w-0">
            <p className="truncate font-medium text-on-surface">{thesis?.title ?? row.thesisId}</p>
            <p className="text-label-sm text-on-surface-muted">{student?.fullName ?? '—'}</p>
          </div>
        );
      },
    },
    { key: 'room', header: 'القاعة', render: (row) => <span className="font-medium text-on-surface">{roomMap.get(row.roomId)?.name ?? row.roomId}</span> },
    { key: 'date', header: 'التاريخ', render: (row) => <span className="font-mono text-mono-sm tabular-nums">{formatArabicDate(row.date)}</span> },
    { key: 'time', header: 'الوقت', render: (row) => <span className="font-mono text-mono-sm tabular-nums">{row.startTime} – {row.endTime}</span> },
    { key: 'status', header: 'الحالة', render: (row) => <MasarBadge tone={row.status === 'confirmed' ? 'available' : 'near-cap'}>{row.status === 'confirmed' ? 'مؤكد' : 'مقترح'}</MasarBadge> },
  ];

  const availableRooms = rooms.filter((r) => r.status === 'available').length;
  const confirmedCount = slots.filter((s) => s.status === 'confirmed').length;
  const metrics: MasarMetricItem[] = [
    { id: 'total', label: 'المناقشات المجدولة', value: slots.length, tone: 'primary' },
    { id: 'confirmed', label: 'المواعيد المؤكدة', value: confirmedCount, tone: 'available' },
    { id: 'rooms', label: 'قاعات تقنية المعلومات المتاحة', value: `${availableRooms}/${rooms.length}`, tone: 'default' },
  ];

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow="الجدولة والمناقشات · استوديو OR-Tools"
        title="استوديو الجدولة الذكية للمناقشات"
        subtitle="توزيع تلقائي خالٍ من التعارض عبر 15 قاعة بكلية تقنية المعلومات وفق تفضيلات نموذج 19."
        actions={
          <>
            <Link to="/scheduling/committees">
              <MasarButton variant="secondary" leadingIcon={<Users className="h-4 w-4" strokeWidth={1.6} />}>لجان المناقشة (نموذج 17)</MasarButton>
            </Link>
            <MasarButton variant="secondary" onClick={() => setManualModalOpen(true)} leadingIcon={<CalendarPlus className="h-4 w-4" strokeWidth={1.6} />}>
              حجز جلسة يدويًا
            </MasarButton>
            <MasarButton variant="primary" disabled={startJob.isPending || polledJob?.status === 'queued' || polledJob?.status === 'running'} onClick={handleRunOptimization} leadingIcon={<Cpu className="h-4 w-4" strokeWidth={1.6} />}>
              تشغيل تحسين OR-Tools
            </MasarButton>
          </>
        }
      />
      {jobBannerState && <MasarAsyncJobBanner job={jobBannerState} onRetry={handleRunOptimization} />}
      <MasarMetricStrip items={metrics} />
      <MasarCard chamfer="md">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <MasarSelect label="تصفية حسب القاعة" value={roomFilter} onChange={(v) => { setRoomFilter(v); setPage(1); }} options={roomOptions} />
          </div>
          <div className="lg:col-span-3">
            <MasarDatePicker label="تصفية حسب التاريخ (يبدأ بالسبت)" value={dateFilter} onChange={(d) => { setDateFilter(d); setPage(1); }} />
          </div>
          <div className="lg:col-span-4">
            <MasarTimeRange label="نطاق الوقت السريع" startTime={startFilter} endTime={endFilter} onStartTimeChange={(t) => { setStartFilter(t); setPage(1); }} onEndTimeChange={(t) => { setEndFilter(t); setPage(1); }} />
          </div>
          <div className="flex items-end lg:col-span-2">
            <MasarButton variant="ghost" fullWidth onClick={resetFilters} leadingIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.6} />}>إعادة ضبط التصفية</MasarButton>
          </div>
        </div>
      </MasarCard>
      <MasarDataTable columns={columns} data={paginatedSlots} getRowId={(s) => s.id} page={page} pageSize={pageSize} totalCount={filteredSlots.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
      <MasarManualSessionModal open={manualModalOpen} onOpenChange={setManualModalOpen} committees={committees} theses={theses} rooms={rooms} />
    </div>
  );
}

export default SchedulingStudioPage;
