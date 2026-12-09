import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpLeft, Download, Search, Users } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCard, MasarDataTable, MasarDrawer, MasarFacultyInvolvementTabs,
  MasarFloatingBulkBar, MasarInput, MasarNotice, MasarPageHeader, MasarSelect,
  MasarSupervisorCombobox, type FacultyInvolvementTab, type SelectOption, type SupervisorOption, type TableColumn,
} from '@/components/masar';
import { computeThesisDelayDays } from '@/domain/rules';
import { THESIS_STAGE_LABELS, type Thesis, type ThesisStage } from '@/domain/schemas';
import {
  useAssignSupervisor, useBulkAssignSupervisor, useFacultyList,
  useStudentsList, useThesesList,
} from '@/hooks/queries/useMasarQueries';
import { useUiStore } from '@/stores/useUiStore';

const STAGE_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'جميع المراحل' },
  ...(Object.entries(THESIS_STAGE_LABELS) as [ThesisStage, string][]).map(([value, label]) => ({ value, label })),
];

export function ThesesWorkbenchPage() {
  const ui = useUiStore();
  const isCoordinator = ui.demoRole === 'coordinator';
  const [involvement, setInvolvement] = useState<FacultyInvolvementTab>('supervised');
  const { data: allFacultyTheses = [] } = useThesesList({ stage: ui.stageFilter, search: ui.searchQuery });
  const { data: theses = [] } = useThesesList({ stage: ui.stageFilter, search: ui.searchQuery, involvement: isCoordinator ? 'all' : involvement });
  const { data: faculty = [] } = useFacultyList();
  const { data: students = [] } = useStudentsList();
  const assignSupervisor = useAssignSupervisor();
  const bulkAssign = useBulkAssignSupervisor();
  const [bulkMode, setBulkMode] = useState(false);
  const [chosenSupervisorId, setChosenSupervisorId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const facultyMap = useMemo(() => new Map(faculty.map((f) => [f.id, f])), [faculty]);
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const supervisorOptions = useMemo<SupervisorOption[]>(
    () => faculty.map((f) => ({
      id: f.id, name: f.fullName, academicRank: f.rank, specialization: f.specializations.join('، '),
      localActiveCount: f.localActiveCount ?? 0, externalActiveCount: f.externalActiveCount ?? 0, externalUniversities: f.externalUniversities ?? [],
    })),
    [faculty],
  );
  const supervisedCount = useMemo(() => allFacultyTheses.filter((t) => t.facultyRole === 'supervisor').length, [allFacultyTheses]);
  const committeeCount = useMemo(() => allFacultyTheses.filter((t) => t.facultyRole === 'committee_member').length, [allFacultyTheses]);
  const totalPages = Math.max(1, Math.ceil(theses.length / ui.pageSize));
  const safePage = Math.min(ui.currentPage, totalPages);
  const pagedTheses = useMemo(() => theses.slice((safePage - 1) * ui.pageSize, safePage * ui.pageSize), [theses, safePage, ui.pageSize]);
  const activeThesis = useMemo(() => theses.find((t) => t.id === ui.selectedThesisId) ?? null, [theses, ui.selectedThesisId]);

  const openInspector = (row: Thesis) => { setBulkMode(false); setFeedback(null); setChosenSupervisorId(row.supervisorId); ui.openThesisDrawer(row.id); };
  const handleAssignSingle = () => {
    if (!activeThesis || !chosenSupervisorId) return;
    assignSupervisor.mutate({ thesisId: activeThesis.id, supervisorId: chosenSupervisorId }, { onSuccess: () => setFeedback('تم إسناد المشرف بنجاح.'), onError: (err) => setFeedback(err instanceof Error ? err.message : 'تعذر إسناد المشرف.') });
  };
  const handleBulkAssign = () => {
    if (!chosenSupervisorId || ui.selectedThesisIds.length === 0) return;
    bulkAssign.mutate({ thesisIds: ui.selectedThesisIds, supervisorId: chosenSupervisorId }, { onSuccess: (res) => { setFeedback(res.errorMessage ?? `تم إسناد ${res.assignedIds.length} رسالة بنجاح.`); if (res.assignedIds.length > 0) ui.clearSelectedTheses(); } });
  };
  const handleExportCsv = () => {
    const rows = theses.filter((t) => ui.selectedThesisIds.includes(t.id));
    const url = URL.createObjectURL(new Blob([['code,title,stage', ...rows.map((r) => `"${r.code}","${r.title}","${THESIS_STAGE_LABELS[r.stage]}"`)].join('\n')], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url; a.download = 'masar-theses-export.csv'; a.click(); URL.revokeObjectURL(url);
  };

  const columns: TableColumn<Thesis>[] = [
    { key: 'code', header: 'الرمز', width: '142px', render: (r) => <span className="whitespace-nowrap font-mono text-mono-sm font-semibold tabular-nums">{r.code}</span> },
    {
      key: 'title', header: 'عنوان الرسالة والطالب',
      render: (r) => <div className="max-w-[240px] min-w-0"><p className="truncate font-medium text-on-surface">{r.title}</p><p className="truncate text-label-sm text-on-surface-muted">{studentMap.get(r.studentId)?.fullName ?? 'طالب غير محدد'}</p></div>,
    },
    isCoordinator
      ? { key: 'supervisor', header: 'المشرف', render: (r) => r.supervisorId ? <span className="block max-w-[140px] truncate">{facultyMap.get(r.supervisorId)?.fullName ?? '—'}</span> : <MasarBadge tone="near-cap">غير مسند</MasarBadge> }
      : { key: 'role', header: 'دوري الأكاديمي', render: (r) => <MasarBadge tone={r.facultyRole === 'committee_member' ? 'info' : 'available'}>{r.facultyRole === 'committee_member' ? 'عضو لجنة' : 'مشرف علمي'}</MasarBadge> },
    { key: 'stage', header: 'المرحلة', render: (r) => <MasarBadge tone="info" className="whitespace-nowrap">{THESIS_STAGE_LABELS[r.stage]}</MasarBadge> },
    {
      key: 'delay', header: 'حالة المدة', align: 'center',
      render: (r) => {
        const m = computeThesisDelayDays(r);
        if (m.isPausedByForm6) return <MasarBadge tone="frozen" className="whitespace-nowrap">تجميد نموذج 6</MasarBadge>;
        return <MasarBadge tone={m.delayDays > 0 ? 'full-cap' : 'available'} className="whitespace-nowrap">{m.delayDays > 0 ? `تأخير ${m.delayDays} يوم` : 'منتظم'}</MasarBadge>;
      },
    },
  ];

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow={isCoordinator ? 'مساحة الإشراف والرسائل' : 'متابعة الإشراف ولجان المناقشة'}
        title={isCoordinator ? 'منضدة الرسائل العلمية' : 'طلابي والإشراف'}
        subtitle={isCoordinator ? 'البحث والتصفية وإسناد المشرفين وفق السقف الوطني (7/7) مع المعاينة الجانبية.' : 'متابعة طلابك تحت الإشراف وتقييماتهم الفصلية والرسائل المشارك في لجان مناقشتها.'}
        actions={isCoordinator ? <Link to="/supervision/smart-matching"><MasarButton variant="secondary" size="sm">مختبر المطابقة الذكية</MasarButton></Link> : undefined}
      />
      {!isCoordinator && (
        <MasarFacultyInvolvementTabs value={involvement} onChange={setInvolvement} supervisedCount={supervisedCount} committeeCount={committeeCount} />
      )}
      <MasarCard chamfer="md">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[260px] flex-1"><MasarInput type="search" value={ui.searchQuery} onChange={(e) => ui.setSearchQuery(e.target.value)} placeholder="ابحث برمز الرسالة، العنوان، أو الكلمات المفتاحية..." leadingIcon={<Search className="h-4 w-4" strokeWidth={1.6} />} /></div>
          <div className="w-full sm:w-52"><MasarSelect value={ui.stageFilter} onChange={(v) => ui.setStageFilter(v as ThesisStage | 'all')} options={STAGE_OPTIONS} /></div>
        </div>
      </MasarCard>
      <MasarDataTable
        columns={columns} data={pagedTheses} getRowId={(r) => r.id}
        selectedIds={isCoordinator ? ui.selectedThesisIds : undefined} onSelectionChange={isCoordinator ? ui.setSelectedThesisIds : undefined}
        onRowClick={openInspector} activeRowId={ui.selectedThesisId}
        page={safePage} pageSize={ui.pageSize} totalCount={theses.length}
        onPageChange={ui.setCurrentPage} onPageSizeChange={(n) => ui.setPageSize(n as 10 | 20 | 50)}
      />
      {isCoordinator && (
        <MasarFloatingBulkBar
          selectedCount={ui.selectedThesisIds.length} onClear={ui.clearSelectedTheses}
          actions={<><MasarButton size="sm" variant="primary" leadingIcon={<Users className="h-4 w-4" strokeWidth={1.6} />} onClick={() => { setBulkMode(true); setFeedback(null); setChosenSupervisorId(null); }}>إسناد مشرف جماعي</MasarButton><MasarButton size="sm" variant="secondary" leadingIcon={<Download className="h-4 w-4" strokeWidth={1.6} />} onClick={handleExportCsv}>تصدير CSV</MasarButton></>}
        />
      )}
      <MasarDrawer
        open={ui.drawerOpen || (isCoordinator && bulkMode)} onOpenChange={(open) => { if (!open) { ui.closeThesisDrawer(); setBulkMode(false); } }}
        title={bulkMode ? `إسناد جماعي (${ui.selectedThesisIds.length} رسائل)` : (activeThesis?.code ?? 'معاينة الرسالة')}
        subtitle={bulkMode ? 'تطبيق سقف الإشراف الوطني 7/7 على الرسائل المحددة' : activeThesis?.title}
        footer={
          bulkMode && isCoordinator ? (
            <MasarButton fullWidth disabled={!chosenSupervisorId || bulkAssign.isPending} onClick={handleBulkAssign}>{bulkAssign.isPending ? 'جاري الإسناد الجماعي...' : 'تأكيد الإسناد الجماعي'}</MasarButton>
          ) : activeThesis ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              {isCoordinator && <MasarButton fullWidth disabled={!chosenSupervisorId || assignSupervisor.isPending} onClick={handleAssignSingle}>{assignSupervisor.isPending ? 'جاري الحفظ...' : 'اعتماد المشرف'}</MasarButton>}
              <Link to={`/supervision/theses/${activeThesis.id}`} className="w-full"><MasarButton fullWidth variant="secondary" trailingIcon={<ArrowUpLeft className="h-4 w-4" strokeWidth={1.6} />}>مساحة العمل</MasarButton></Link>
            </div>
          ) : null
        }
      >
        <div className="space-y-4">
          {!bulkMode && activeThesis && (
            <div className="space-y-2 border-b border-divider pb-3">
              <p className="text-body-sm text-on-surface-muted">{activeThesis.abstract}</p>
              <div className="flex flex-wrap gap-3"><MasarBadge tone="info">{THESIS_STAGE_LABELS[activeThesis.stage]}</MasarBadge><MasarBadge tone={activeThesis.form6Freeze.isFrozen ? 'frozen' : 'neutral'}>{studentMap.get(activeThesis.studentId)?.fullName ?? 'طالب غير محدد'}</MasarBadge></div>
            </div>
          )}
          {isCoordinator && <MasarSupervisorCombobox label="اختيار المشرف الأكاديمي (الحد الوطني 7/7)" supervisors={supervisorOptions} value={chosenSupervisorId} onChange={setChosenSupervisorId} />}
          {feedback && <MasarNotice tone="info">{feedback}</MasarNotice>}
        </div>
      </MasarDrawer>
    </div>
  );
}

export default ThesesWorkbenchPage;
