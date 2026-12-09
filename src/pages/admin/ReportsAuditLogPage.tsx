import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  MasarBadge,
  MasarCard,
  MasarDataTable,
  MasarInput,
  MasarMetricStrip,
  MasarPageHeader,
  type MasarMetricItem,
  type TableColumn,
} from '@/components/masar';
import { getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import { DEMO_ROLE_LABELS, type AuditLogEntry } from '@/domain/schemas';
import { useAuditLogs, useBlindReviewsList, useFacultyList, useThesesList } from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';

const AUDIT_COLUMNS: TableColumn<AuditLogEntry>[] = [
  {
    key: 'timestamp',
    header: 'التاريخ والوقت',
    render: (entry) => <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">{formatArabicDate(entry.timestamp)}</span>,
  },
  {
    key: 'actor',
    header: 'الفاعل والدور',
    render: (entry) => (
      <div>
        <p className="text-body-sm font-semibold text-on-surface">{entry.actorName}</p>
        <p className="text-label-sm text-on-surface-muted">{DEMO_ROLE_LABELS[entry.actorRole]}</p>
      </div>
    ),
  },
  {
    key: 'action',
    header: 'الإجراء الموثق',
    render: (entry) => <MasarBadge tone="info">{entry.action}</MasarBadge>,
  },
  {
    key: 'entity',
    header: 'الكيان',
    render: (entry) => <span className="whitespace-nowrap font-mono text-mono-sm text-on-surface tabular-nums">{entry.entityType} · {entry.entityId}</span>,
  },
  {
    key: 'details',
    header: 'التفاصيل',
    render: (entry) => <p className="max-w-xs truncate text-body-sm text-on-surface">{entry.details}</p>,
  },
];

export function ReportsAuditLogPage() {
  const { data: faculty = [] } = useFacultyList();
  const { data: theses = [] } = useThesesList();
  const { data: blindReviews = [] } = useBlindReviewsList();
  const { data: auditLogs = [] } = useAuditLogs();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const totalLoad = faculty.reduce((sum, member) => sum + getFacultyTotalLoad(member), 0);
  const maxCapacity = Math.max(1, faculty.length * NATIONAL_SUPERVISION_CAP);
  const utilizationPct = Math.round((totalLoad / maxCapacity) * 100);
  const frozenCount = theses.filter((t) => t.form6Freeze.isFrozen).length;
  const compliantReviews = blindReviews.filter((r) => r.status !== 'overdue').length;
  const compliancePct = blindReviews.length > 0 ? Math.round((compliantReviews / blindReviews.length) * 100) : 100;

  const metrics: MasarMetricItem[] = [
    { id: 'util', label: 'استغلال السقف الإشرافي', value: `${utilizationPct}%`, hint: `${totalLoad}/${maxCapacity} مقعد`, tone: utilizationPct >= 85 ? 'near-cap' : 'primary' },
    { id: 'frozen', label: 'حالات تجميد نموذج 6', value: frozenCount, hint: `من ${theses.length} رسالة`, tone: frozenCount > 0 ? 'near-cap' : 'available' },
    { id: 'comp', label: 'امتثال مهلة نموذج 23', value: `${compliancePct}%`, hint: `${compliantReviews}/${blindReviews.length} ضمن 30 يوماً`, tone: compliancePct >= 80 ? 'available' : 'full-cap' },
    { id: 'logs', label: 'سجلات التدقيق الموثقة', value: auditLogs.length, hint: 'غير قابل للتعديل', tone: 'default' },
  ];

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter((entry) =>
      [entry.actorName, entry.action, entry.entityType, entry.entityId, entry.details, DEMO_ROLE_LABELS[entry.actorRole]]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [auditLogs, query]);

  const paginatedLogs = filteredLogs.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow="الحوكمة والامتثال الأكاديمي"
        title="التقارير الإحصائية وسجل التدقيق غير القابل للتعديل"
        subtitle="مؤشرات استغلال السقف الإشرافي، تجميد القيد (نموذج 6)، الامتثال لمهلة التحكيم السري (نموذج 23)، وسجل العمليات الزمني."
      />

      <MasarMetricStrip items={metrics} />

      <MasarCard chamfer="md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-md flex-1">
            <MasarInput
              type="search"
              label="تصفية سجل التدقيق"
              placeholder="ابحث باسم الفاعل أو نوع الإجراء أو التفاصيل..."
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              leadingIcon={<Search className="h-4 w-4" strokeWidth={1.6} />}
            />
          </div>
          <MasarBadge tone="neutral">{filteredLogs.length} سجل مطابق</MasarBadge>
        </div>
      </MasarCard>

      <MasarDataTable
        columns={AUDIT_COLUMNS}
        data={paginatedLogs}
        getRowId={(entry) => entry.id}
        page={page}
        pageSize={pageSize}
        totalCount={filteredLogs.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
        emptyMessage="لا توجد سجلات تدقيق مطابقة لمعايير البحث الحالية."
      />
    </div>
  );
}

export default ReportsAuditLogPage;
