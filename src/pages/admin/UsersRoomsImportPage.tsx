import { useState } from 'react';
import { Building2, GraduationCap, Pencil, Plus, Power } from 'lucide-react';
import {
  MasarBadge, MasarButton, MasarCsvImportPanel, MasarDataTable, MasarInlineTags,
  MasarNotice, MasarPageHeader, MasarRoomModal, MasarStudentModal, type TableColumn,
} from '@/components/masar';
import type { DefenseRoom, Student } from '@/domain/schemas';
import {
  useRooms, useStudentsList, useToggleCoordinatorStudentStatus, useUpdateCoordinatorRoom,
} from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage } from '@/lib/apiErrors';

type AdminTab = 'rooms' | 'students' | 'csv';

export function UsersRoomsImportPage() {
  const { data: rooms = [] } = useRooms();
  const { data: students = [] } = useStudentsList();
  const updateRoom = useUpdateCoordinatorRoom();
  const toggleStudentStatus = useToggleCoordinatorStudentStatus();
  const [tab, setTab] = useState<AdminTab>('rooms');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<DefenseRoom | null>(null);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const roomColumns: TableColumn<DefenseRoom>[] = [
    {
      key: 'name', header: 'القاعة والمبنى',
      render: (room) => (
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
          <div><p className="text-body-sm font-semibold text-on-surface">{room.name}</p><p className="text-label-sm text-on-surface-muted">{room.building}</p></div>
        </div>
      ),
    },
    { key: 'capacity', header: 'السعة', align: 'center', render: (r) => <span className="font-mono text-mono-sm font-semibold tabular-nums">{r.capacity} مقعد</span> },
    { key: 'equipment', header: 'التجهيزات', render: (r) => <MasarInlineTags items={[r.hasProjector ? 'جهاز عرض' : '', r.hasVideoConf ? 'مناقشة مرئية' : ''].filter(Boolean)} emptyText="تجهيز أساسي" /> },
    { key: 'status', header: 'الحالة', render: (r) => <MasarBadge tone={r.status === 'available' ? 'available' : 'near-cap'}>{r.status === 'available' ? 'متاحة للجدولة' : 'تحت الصيانة'}</MasarBadge> },
    {
      key: 'actions', header: 'إجراءات', align: 'end',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          <MasarButton size="sm" variant="ghost" leadingIcon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />} onClick={() => { setEditingRoom(r); setRoomModalOpen(true); }}>تعديل</MasarButton>
          <MasarButton size="sm" variant="ghost" leadingIcon={<Power className="h-3.5 w-3.5" strokeWidth={1.6} />} onClick={() => {
            setActionError(null);
            updateRoom.mutate({ id: r.id, isAvailable: r.status !== 'available' }, { onError: (err) => setActionError(extractArabicErrorMessage(err, 'تعذر تحديث حالة القاعة.')) });
          }}>{r.status === 'available' ? 'تعطيل' : 'تفعيل'}</MasarButton>
        </div>
      ),
    },
  ];

  const studentColumns: TableColumn<Student>[] = [
    {
      key: 'student', header: 'الطالب',
      render: (s) => (
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
          <div><p className="text-body-sm font-semibold text-on-surface">{s.fullName}</p><p className="text-label-sm text-on-surface-muted">{s.email}</p></div>
        </div>
      ),
    },
    { key: 'reg', header: 'رقم القيد', render: (s) => <span className="font-mono text-mono-sm tabular-nums">{s.registrationNumber}</span> },
    { key: 'track', header: 'التخصص', render: (s) => <span className="text-body-sm text-on-surface">{s.track}</span> },
    { key: 'gpa', header: 'المعدل', align: 'center', render: (s) => <span className="font-mono text-mono-sm tabular-nums">{s.gpa.toFixed(2)}</span> },
    { key: 'status', header: 'الحالة', render: (s) => <MasarBadge tone={s.isActive === false ? 'full-cap' : 'available'}>{s.isActive === false ? 'معطّل' : 'نشط'}</MasarBadge> },
    {
      key: 'actions', header: 'إجراءات', align: 'end',
      render: (s) => (
        <div className="flex items-center justify-end gap-1.5">
          <MasarButton size="sm" variant="ghost" leadingIcon={<Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />} onClick={() => { setEditingStudent(s); setStudentModalOpen(true); }}>تعديل</MasarButton>
          <MasarButton size="sm" variant="ghost" leadingIcon={<Power className="h-3.5 w-3.5" strokeWidth={1.6} />} onClick={() => {
            setActionError(null);
            toggleStudentStatus.mutate({ id: s.id, isActive: s.isActive === false }, { onError: (err) => setActionError(extractArabicErrorMessage(err, 'تعذر تغيير حالة الطالب.')) });
          }}>{s.isActive === false ? 'تفعيل' : 'تعطيل'}</MasarButton>
        </div>
      ),
    },
  ];

  const activeListLength = tab === 'rooms' ? rooms.length : students.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / pageSize));
  const safePage = Math.min(page, totalPages);

  return (
    <div className="space-y-5">
      <MasarPageHeader
        eyebrow="إدارة البنية التحتية والمستخدمين" title="إدارة القاعات والطلبة وبيانات CSV"
        subtitle="إضافة وتعديل قاعات المناقشة وطلبة الدراسات العليا أو تنفيذ الاستيراد الجماعي عبر CSV."
        actions={
          tab === 'rooms' ? (
            <MasarButton variant="primary" size="sm" leadingIcon={<Plus className="h-4 w-4" strokeWidth={1.6} />} onClick={() => { setEditingRoom(null); setRoomModalOpen(true); }}>+ إضافة قاعة جديدة</MasarButton>
          ) : tab === 'students' ? (
            <MasarButton variant="primary" size="sm" leadingIcon={<Plus className="h-4 w-4" strokeWidth={1.6} />} onClick={() => { setEditingStudent(null); setStudentModalOpen(true); }}>+ إضافة طالب جديد</MasarButton>
          ) : undefined
        }
      />
      <div className="flex flex-wrap gap-2">
        <MasarButton size="sm" variant={tab === 'rooms' ? 'primary' : 'secondary'} onClick={() => { setTab('rooms'); setPage(1); }}>القاعات ({rooms.length})</MasarButton>
        <MasarButton size="sm" variant={tab === 'students' ? 'primary' : 'secondary'} onClick={() => { setTab('students'); setPage(1); }}>الطلبة ({students.length})</MasarButton>
        <MasarButton size="sm" variant={tab === 'csv' ? 'primary' : 'secondary'} onClick={() => setTab('csv')}>استيراد CSV</MasarButton>
      </div>
      {actionError && <MasarNotice tone="full-cap">{actionError}</MasarNotice>}
      {tab === 'csv' && <MasarCsvImportPanel roomsCount={rooms.length} />}
      {tab === 'rooms' && (
        <MasarDataTable columns={roomColumns} data={rooms.slice((safePage - 1) * pageSize, safePage * pageSize)} getRowId={(r) => r.id} page={safePage} pageSize={pageSize} totalCount={rooms.length} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} emptyMessage="لا توجد قاعات مناقشة مسجلة حالياً." />
      )}
      {tab === 'students' && (
        <MasarDataTable columns={studentColumns} data={students.slice((safePage - 1) * pageSize, safePage * pageSize)} getRowId={(s) => s.id} page={safePage} pageSize={pageSize} totalCount={students.length} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} emptyMessage="لا يوجد طلبة مسجلون حالياً." />
      )}
      <MasarRoomModal open={roomModalOpen} onOpenChange={setRoomModalOpen} editingRoom={editingRoom} />
      <MasarStudentModal open={studentModalOpen} onOpenChange={setStudentModalOpen} editingStudent={editingStudent} />
    </div>
  );
}

export default UsersRoomsImportPage;
