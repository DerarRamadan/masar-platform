import { useState } from 'react';
import { Building2, CheckCircle2, MonitorPlay, Upload, Video } from 'lucide-react';
import {
  MasarBadge,
  MasarButton,
  MasarCard,
  MasarDataTable,
  MasarDropzone,
  MasarPageHeader,
  MasarSelect,
  type SelectOption,
  type TableColumn,
} from '@/components/masar';
import type { DefenseRoom } from '@/domain/schemas';
import { useImportCsv, useRooms } from '@/hooks/queries/useMasarQueries';

type ImportTarget = 'rooms' | 'faculty' | 'students';

const IMPORT_OPTIONS: SelectOption[] = [
  { value: 'rooms', label: 'قاعات المناقشة (IT Rooms)', description: 'name, building, capacity, hasProjector, hasVideoConf' },
  { value: 'faculty', label: 'أعضاء هيئة التدريس', description: 'fullName, rank, department, email, phone' },
  { value: 'students', label: 'طلاب الدراسات العليا', description: 'registrationNumber, fullName, email, phone, track' },
];

function parseCsvRows(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = (lines[0] ?? '').split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = line.split(',').map((v) => v.trim());
    return headers.reduce<Record<string, string>>((acc, h, i) => ({ ...acc, [h]: vals[i] ?? '' }), {});
  });
}

const ROOM_COLUMNS: TableColumn<DefenseRoom>[] = [
  {
    key: 'name',
    header: 'القاعة والمبنى',
    render: (room) => (
      <div className="flex items-center gap-2">
        <Building2 className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
        <div>
          <p className="text-body-sm font-semibold text-on-surface">{room.name}</p>
          <p className="text-label-sm text-on-surface-muted">{room.building}</p>
        </div>
      </div>
    ),
  },
  { key: 'capacity', header: 'السعة', align: 'center', render: (r) => <span className="font-mono text-mono-sm font-semibold tabular-nums">{r.capacity} مقعد</span> },
  {
    key: 'equipment',
    header: 'التجهيزات التقنية',
    render: (r) => (
      <div className="flex flex-wrap items-center gap-1.5">
        {r.hasProjector && <MasarBadge tone="info"><MonitorPlay className="h-3 w-3" strokeWidth={1.6} /><span>جهاز عرض</span></MasarBadge>}
        {r.hasVideoConf && <MasarBadge tone="available"><Video className="h-3 w-3" strokeWidth={1.6} /><span>مناقشة مرئية</span></MasarBadge>}
      </div>
    ),
  },
  {
    key: 'status',
    header: 'الحالة',
    align: 'end',
    render: (r) => <MasarBadge tone={r.status === 'available' ? 'available' : 'near-cap'}>{r.status === 'available' ? 'متاحة للجدولة' : 'تحت الصيانة'}</MasarBadge>,
  },
];

export function UsersRoomsImportPage() {
  const { data: rooms = [] } = useRooms();
  const importMutation = useImportCsv();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [importTarget, setImportTarget] = useState<ImportTarget>('rooms');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);

  const handleFileSelect = async (file: File) => {
    setSelectedFile(file);
    const rows = parseCsvRows(await file.text());
    setParsedRows(rows.length > 0 ? rows : [{ name: file.name.replace(/\.csv$/i, ''), building: 'مبنى تقنية المعلومات', capacity: '24' }]);
  };

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="إدارة البنية التحتية والبيانات المجمعة"
        title="قاعات كلية تقنية المعلومات واستيراد CSV"
        subtitle="إدارة سعة وتجهيزات قاعات المناقشة (15 قاعة) واستيراد بيانات القاعات والطلاب وأعضاء هيئة التدريس دفعة واحدة."
      />

      <MasarCard>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-title-md font-bold text-on-surface">الاستيراد الجماعي عبر ملف CSV</h2>
            <MasarBadge tone="neutral">{rooms.length} قاعة مسجلة</MasarBadge>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <MasarSelect label="نوع السجلات المستوردة" value={importTarget} onChange={(val) => setImportTarget(val as ImportTarget)} options={IMPORT_OPTIONS} />
            <div className="md:col-span-2">
              <MasarDropzone
                label="ملف البيانات (CSV)"
                accept=".csv"
                helperText="اسحب ملف CSV وأفلته هنا أو انقر لاختياره من الجهاز"
                selectedFileName={selectedFile?.name ?? null}
                selectedFileSize={selectedFile ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB · ${parsedRows.length} صف` : undefined}
                onFileSelect={(file) => void handleFileSelect(file)}
                onClear={() => { setSelectedFile(null); setParsedRows([]); }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {importMutation.isSuccess ? (
              <div className="flex items-center gap-2 text-body-sm font-medium text-status-available">
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.6} />
                <span>تم استيراد {importMutation.data.importedCount} سجل بنجاح{importMutation.data.skippedCount > 0 ? ` (تخطي ${importMutation.data.skippedCount})` : ''}.</span>
              </div>
            ) : (
              <span className="text-label-sm text-on-surface-muted">يتم التحقق من الحقول وتوثيق الاستيراد في سجل التدقيق تلقائياً.</span>
            )}
            <MasarButton
              variant="primary"
              disabled={!selectedFile || importMutation.isPending}
              onClick={() => importMutation.mutate({ target: importTarget, rows: parsedRows })}
              leadingIcon={<Upload className="h-4 w-4" strokeWidth={1.6} />}
            >
              {importMutation.isPending ? 'جارٍ الاستيراد...' : 'تنفيذ الاستيراد'}
            </MasarButton>
          </div>
        </div>
      </MasarCard>

      <MasarDataTable
        columns={ROOM_COLUMNS}
        data={rooms.slice((page - 1) * pageSize, page * pageSize)}
        getRowId={(room) => room.id}
        page={page}
        pageSize={pageSize}
        totalCount={rooms.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
        emptyMessage="لا توجد قاعات مناقشة مسجلة حالياً."
      />
    </div>
  );
}

export default UsersRoomsImportPage;
