import { useState } from 'react';
import { CheckCircle2, Download, Upload } from 'lucide-react';
import { useImportCsv } from '@/hooks/queries/useMasarQueries';
import { MasarDropzone, MasarSelect } from './MasarInputs';
import { MasarBadge, MasarButton, MasarCard, MasarNotice } from './MasarPrimitives';
import type { SelectOption } from './types';

type ImportTarget = 'rooms' | 'faculty' | 'students';

const IMPORT_OPTIONS: SelectOption[] = [
  { value: 'rooms', label: 'قاعات المناقشة (تقنية المعلومات)', description: 'name, building, capacity, hasProjector, hasVideoConf' },
  { value: 'faculty', label: 'أعضاء هيئة التدريس', description: 'fullName, rank, department, email, phone' },
  { value: 'students', label: 'طلاب الدراسات العليا', description: 'registrationNumber, fullName, email, phone, track' },
];

const TEMPLATE_HEADERS: Record<ImportTarget, string> = {
  rooms: 'name,building,capacity,hasProjector,hasVideoConf\nقاعة 101,مبنى تقنية المعلومات,30,true,true',
  faculty: 'fullName,rank,department,email,phone\nد. زايد العربي خليفة,أستاذ مشارك,هندسة البرمجيات,z.khalifa@zu.edu.ly,0912345678',
  students: 'registrationNumber,fullName,email,phone,track\n2026101,أحمد سالم الشريف,a.sharif@zu.edu.ly,0921234567,هندسة البرمجيات',
};

function parseCsvRows(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = (lines[0] ?? '').split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const vals = line.split(',').map((v) => v.trim());
    return headers.reduce<Record<string, string>>((acc, h, i) => ({ ...acc, [h]: vals[i] ?? '' }), {});
  });
}

export function MasarCsvImportPanel({ roomsCount }: { roomsCount: number }) {
  const importMutation = useImportCsv();
  const [importTarget, setImportTarget] = useState<ImportTarget>('rooms');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);

  const handleFileSelect = async (file: File) => {
    setSelectedFile(file);
    const rows = parseCsvRows(await file.text());
    setParsedRows(rows.length > 0 ? rows : [{ name: file.name.replace(/\.csv$/i, ''), building: 'مبنى تقنية المعلومات', capacity: '24' }]);
  };

  const handleDownloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE_HEADERS[importTarget]], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `masar-template-${importTarget}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <MasarCard chamfer="lg" innerClassName="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider pb-3">
        <h2 className="font-headline text-headline-md text-on-surface">الاستيراد الجماعي عبر ملف CSV</h2>
        <MasarBadge tone="neutral">{roomsCount} قاعة مسجلة</MasarBadge>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end lg:col-span-5">
          <div className="flex-1">
            <MasarSelect
              label="نوع السجلات المستوردة"
              value={importTarget}
              onChange={(val) => setImportTarget(val as ImportTarget)}
              options={IMPORT_OPTIONS}
            />
          </div>
          <MasarButton
            variant="secondary"
            onClick={handleDownloadTemplate}
            leadingIcon={<Download className="h-4 w-4" strokeWidth={1.6} />}
          >
            قالب CSV
          </MasarButton>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end lg:col-span-7">
          <div className="flex-1">
            <MasarDropzone
              compact
              label="ملف البيانات (CSV)"
              accept=".csv"
              helperText="اسحب ملف CSV هنا أو انقر لاختياره من الجهاز"
              selectedFileName={selectedFile?.name ?? null}
              selectedFileSize={selectedFile ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB · ${parsedRows.length} صف` : undefined}
              onFileSelect={(file) => void handleFileSelect(file)}
              onClear={() => {
                setSelectedFile(null);
                setParsedRows([]);
              }}
            />
          </div>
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
      {importMutation.isSuccess && (
        <MasarNotice tone="available" icon={<CheckCircle2 className="h-4 w-4" strokeWidth={1.6} />}>
          تم استيراد {importMutation.data.importedCount} سجل بنجاح
          {importMutation.data.skippedCount > 0 ? ` (تخطي ${importMutation.data.skippedCount})` : ''}.
        </MasarNotice>
      )}
    </MasarCard>
  );
}
