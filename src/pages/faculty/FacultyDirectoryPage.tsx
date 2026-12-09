import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { MessageCircle, Pencil, Plus, Power, Search } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarDataTable, MasarFacultyModal, MasarInlineTags,
  MasarInput, MasarMetricStrip, MasarNotice, MasarPageHeader, MasarQuotaBar, MasarSelect,
  type MasarMetricItem, type SelectOption, type TableColumn,
} from '@/components/masar';
import { getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import type { AcademicRank, FacultyMember } from '@/domain/schemas';
import { useFacultyList, useToggleCoordinatorFacultyStatus } from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage } from '@/lib/apiErrors';
import { buildWhatsAppUrl, getArabicMonogram } from '@/lib/utils';

type AvailabilityFilter = 'all' | 'available' | 'near_cap' | 'full_cap';

const AVAILABILITY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'جميع حالات النصاب' },
  { value: 'available', label: 'متاح للإشراف (أقل من 6/7)' },
  { value: 'near_cap', label: 'قريب من السقف (6/7)' },
  { value: 'full_cap', label: 'مكتمل السقف الوطني (7/7)' },
];

const RANK_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'جميع الدرجات العلمية' },
  { value: 'أستاذ', label: 'أستاذ' },
  { value: 'أستاذ مشارك', label: 'أستاذ مشارك' },
  { value: 'أستاذ مساعد', label: 'أستاذ مساعد' },
  { value: 'محاضر', label: 'محاضر' },
];

function getQuotaStatus(member: FacultyMember): { label: string; tone: 'available' | 'near-cap' | 'full-cap' } {
  if (member.isActive === false) return { label: 'معطّل', tone: 'full-cap' };
  const total = getFacultyTotalLoad(member);
  if (total >= NATIONAL_SUPERVISION_CAP) return { label: 'مكتمل 7/7', tone: 'full-cap' };
  if (total === NATIONAL_SUPERVISION_CAP - 1) return { label: 'قريب 6/7', tone: 'near-cap' };
  return { label: 'متاح للإشراف', tone: 'available' };
}

export function FacultyDirectoryPage() {
  const navigate = useNavigate();
  const { data: faculty = [] } = useFacultyList();
  const toggleStatus = useToggleCoordinatorFacultyStatus();
  const [search, setSearch] = useState('');
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [rankFilter, setRankFilter] = useState<AcademicRank | 'all'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<FacultyMember | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const stats = useMemo(() => {
    let available = 0; let nearCap = 0; let fullCap = 0;
    for (const member of faculty) {
      const total = getFacultyTotalLoad(member);
      if (total >= NATIONAL_SUPERVISION_CAP) fullCap += 1;
      else if (total === NATIONAL_SUPERVISION_CAP - 1) nearCap += 1;
      else available += 1;
    }
    return { total: faculty.length, available, nearCap, fullCap };
  }, [faculty]);

  const metrics: MasarMetricItem[] = [
    { id: 'total', label: 'إجمالي أعضاء هيئة التدريس', value: stats.total, hint: 'عضو هيئة تدريس', tone: 'primary' },
    { id: 'avail', label: 'متاحون للإشراف', value: stats.available, hint: 'أقل من 6 طلاب', tone: 'available' },
    { id: 'near', label: 'قريبون من السقف 6/7', value: stats.nearCap, hint: 'مقعد واحد متبقٍ', tone: 'near-cap' },
    { id: 'full', label: 'مكتملو السقف 7/7', value: stats.fullCap, hint: 'مغلق تلقائياً', tone: 'full-cap' },
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faculty.filter((member) => {
      const total = getFacultyTotalLoad(member);
      if (availability === 'available' && total >= NATIONAL_SUPERVISION_CAP - 1) return false;
      if (availability === 'near_cap' && total !== NATIONAL_SUPERVISION_CAP - 1) return false;
      if (availability === 'full_cap' && total < NATIONAL_SUPERVISION_CAP) return false;
      if (rankFilter !== 'all' && member.rank !== rankFilter) return false;
      if (!q) return true;
      return member.fullName.toLowerCase().includes(q) || member.email.toLowerCase().includes(q) || member.specializations.some((spec) => spec.toLowerCase().includes(q));
    });
  }, [faculty, search, availability, rankFilter]);

  const paginated = useMemo(() => filtered.slice((page - 1) * pageSize, page * pageSize), [filtered, page, pageSize]);

  const handleToggle = (row: FacultyMember) => {
    setActionError(null);
    toggleStatus.mutate(
      { id: row.id, isActive: row.isActive === false },
      { onError: (err) => setActionError(extractArabicErrorMessage(err, 'تعذر تغيير حالة الحساب.')) },
    );
  };

  const columns: TableColumn<FacultyMember>[] = [
    {
      key: 'member', header: 'عضو هيئة التدريس',
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] bg-primary/10 font-title text-body-md font-bold text-primary">{getArabicMonogram(row.fullName)}</span>
          <div className="min-w-0"><p className="truncate font-medium text-on-surface">{row.fullName}</p><p className="truncate text-label-sm text-on-surface-muted">{row.email}</p></div>
        </div>
      ),
    },
    { key: 'rank', header: 'الدرجة العلمية', render: (row) => <span className="text-body-sm text-on-surface">{row.rank}</span> },
    { key: 'specializations', header: 'التخصصات البحثية', render: (row) => <MasarInlineTags items={row.specializations.slice(0, 2)} /> },
    { key: 'quota', header: 'النصاب الوطني (7/7)', render: (row) => <MasarQuotaBar localCount={row.localActiveCount} externalCount={row.externalActiveCount} compact /> },
    { key: 'status', header: 'الحالة', render: (row) => { const s = getQuotaStatus(row); return <MasarBadge tone={s.tone}>{s.label}</MasarBadge>; } },
    {
      key: 'actions', header: 'إجراءات', align: 'end',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <MasarButton size="sm" variant="ghost" leadingIcon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />} onClick={() => { setEditingFaculty(row); setModalOpen(true); }}>تعديل</MasarButton>
          <MasarButton size="sm" variant="ghost" leadingIcon={<Power className="h-3.5 w-3.5" strokeWidth={1.6} />} onClick={() => handleToggle(row)}>{row.isActive === false ? 'تفعيل' : 'تعطيل'}</MasarButton>
          <a href={buildWhatsAppUrl(row.phone, `السلام عليكم ${row.fullName}، تواصل من منصة مسار بخصوص الإشراف الأكاديمي.`)} target="_blank" rel="noopener noreferrer">
            <MasarButton variant="whatsapp" size="sm" leadingIcon={<MessageCircle className="h-3.5 w-3.5" strokeWidth={1.6} />}>واتساب</MasarButton>
          </a>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow="سجل هيئة التدريس والنصاب الوطني" title="دليل أعضاء هيئة التدريس"
        subtitle="متابعة نصاب الإشراف المحلي والخارجي وفق السقف الوطني الموحد (7/7 طلاب)."
        actions={<MasarButton variant="primary" size="sm" leadingIcon={<Plus className="h-4 w-4" strokeWidth={1.6} />} onClick={() => { setEditingFaculty(null); setModalOpen(true); }}>+ إضافة عضو هيئة تدريس</MasarButton>}
      />
      {actionError && <MasarNotice tone="full-cap">{actionError}</MasarNotice>}
      <MasarMetricStrip items={metrics} />
      <MasarCard chamfer="md">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[260px] flex-1"><MasarInput type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="ابحث بالاسم أو البريد أو التخصص..." leadingIcon={<Search className="h-4 w-4" strokeWidth={1.6} />} /></div>
          <div className="w-full sm:w-52"><MasarSelect value={availability} onChange={(val) => { setAvailability(val as AvailabilityFilter); setPage(1); }} options={AVAILABILITY_OPTIONS} placeholder="تصفية حسب النصاب" /></div>
          <div className="w-full sm:w-52"><MasarSelect value={rankFilter} onChange={(val) => { setRankFilter(val as AcademicRank | 'all'); setPage(1); }} options={RANK_OPTIONS} placeholder="تصفية حسب الدرجة" /></div>
        </div>
      </MasarCard>
      <MasarDataTable columns={columns} data={paginated} getRowId={(row) => row.id} onRowClick={(row) => navigate(`/faculty/${row.id}`)} emptyMessage="لا يوجد أعضاء هيئة تدريس مطابقون لمعايير البحث." page={page} pageSize={pageSize} totalCount={filtered.length} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
      <MasarFacultyModal open={modalOpen} onOpenChange={setModalOpen} editingFaculty={editingFaculty} />
    </div>
  );
}

export default FacultyDirectoryPage;
