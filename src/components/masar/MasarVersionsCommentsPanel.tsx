import { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Link2, MessageSquarePlus, RotateCcw, Upload } from 'lucide-react';
import { createThesisCommentInputSchema, createThesisVersionInputSchema, formatZodErrorToArabic } from '@/domain/validation';
import {
  useAddThesisComment,
  useAddThesisVersion,
  useThesisComments,
  useThesisVersions,
  useToggleThesisCommentStatus,
} from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage, MasarApiError } from '@/lib/apiErrors';
import { formatArabicDate } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';
import { MasarForm } from './MasarForm';
import { MasarDropzone, MasarInput, MasarSelect, MasarTextarea } from './MasarInputs';
import { MasarBadge, MasarButton, MasarCard, MasarNotice } from './MasarPrimitives';

export interface MasarVersionsCommentsPanelProps {
  thesisId: string;
}

export function MasarVersionsCommentsPanel({ thesisId }: MasarVersionsCommentsPanelProps) {
  const demoRole = useUiStore((s) => s.demoRole);
  const canResolveComments = demoRole === 'coordinator' || demoRole === 'faculty';
  const { data: versions = [], isLoading: loadingVersions } = useThesisVersions(thesisId);
  const { data: comments = [], isLoading: loadingComments } = useThesisComments(thesisId);
  const addVersion = useAddThesisVersion();
  const addComment = useAddThesisComment();
  const toggleComment = useToggleThesisCommentStatus();

  const [storageMode, setStorageMode] = useState<'upload' | 'drive'>('upload');
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null);
  const [driveUrl, setDriveUrl] = useState('');
  const [driveFileName, setDriveFileName] = useState('');
  const [versionError, setVersionError] = useState<string | null>(null);
  const [versionNotice, setVersionNotice] = useState<string | null>(null);

  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [pageRef, setPageRef] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentFieldErrors, setCommentFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!selectedVersionId && versions.length > 0) {
      const latest = versions[versions.length - 1];
      if (latest) setSelectedVersionId(latest.id);
    }
  }, [versions, selectedVersionId]);

  const handleUploadVersion = () => {
    setVersionError(null);
    setVersionNotice(null);

    const payload =
      storageMode === 'upload'
        ? {
            fileName: selectedFile?.name ?? '',
            fileSizeBytes: selectedFile?.size ?? 0,
            storageType: 'upload' as const,
            fileUrl: selectedFile ? `/uploads/${encodeURIComponent(selectedFile.name)}` : '',
          }
        : {
            fileName: driveFileName.trim() || 'نسخة-الرسالة.pdf',
            fileSizeBytes: 1_024_000,
            storageType: 'drive' as const,
            fileUrl: driveUrl.trim(),
          };

    const parsed = createThesisVersionInputSchema.safeParse(payload);
    if (!parsed.success) {
      setVersionError(formatZodErrorToArabic(parsed.error).message);
      return;
    }

    addVersion.mutate(
      { thesisId, ...parsed.data },
      {
        onSuccess: (created) => {
          setSelectedFile(null);
          setDriveUrl('');
          setDriveFileName('');
          setSelectedVersionId(created.id);
          setVersionNotice(`تم حفظ النسخة v${created.versionNumber} (${created.fileName}) في قاعدة البيانات بنجاح.`);
        },
        onError: (err) => {
          setVersionError(extractArabicErrorMessage(err, 'تعذر حفظ نسخة الرسالة.'));
        },
      }
    );
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError(null);
    setCommentFieldErrors({});

    const targetVersionId = selectedVersionId || versions[versions.length - 1]?.id || '';
    const parsed = createThesisCommentInputSchema.safeParse({
      versionId: targetVersionId,
      pageRef: pageRef.trim(),
      body: commentBody.trim(),
    });

    if (!parsed.success) {
      const formatted = formatZodErrorToArabic(parsed.error);
      setCommentFieldErrors(formatted.fieldErrors);
      setCommentError(formatted.message);
      return;
    }

    addComment.mutate(
      { thesisId, ...parsed.data },
      {
        onSuccess: () => {
          setPageRef('');
          setCommentBody('');
        },
        onError: (err) => {
          if (err instanceof MasarApiError) setCommentFieldErrors(err.fieldErrors);
          setCommentError(extractArabicErrorMessage(err, 'تعذر إضافة الملاحظة العلمية.'));
        },
      }
    );
  };

  const versionOptions = versions.map((v) => ({
    value: v.id,
    label: `النسخة v${v.versionNumber} — ${v.fileName}`,
  }));

  const versionNumberMap = new Map(versions.map((v) => [v.id, v.versionNumber]));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <MasarCard chamfer="md" innerClassName="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider pb-3">
          <div>
            <h2 className="font-title text-title-md font-semibold text-on-surface">سجل نسخ الرسالة (PDF)</h2>
            <p className="text-label-sm text-on-surface-muted">أرشيف غير قابل للتعديل لجميع المسودات المرفوعة</p>
          </div>
          <MasarBadge tone="info">{versions.length} نسخ</MasarBadge>
        </div>

        <div className="flex flex-wrap gap-2">
          <MasarButton
            type="button"
            size="sm"
            variant={storageMode === 'upload' ? 'primary' : 'secondary'}
            leadingIcon={<Upload className="h-3.5 w-3.5" strokeWidth={1.6} />}
            onClick={() => setStorageMode('upload')}
          >
            رفع ملف PDF
          </MasarButton>
          <MasarButton
            type="button"
            size="sm"
            variant={storageMode === 'drive' ? 'primary' : 'secondary'}
            leadingIcon={<Link2 className="h-3.5 w-3.5" strokeWidth={1.6} />}
            onClick={() => setStorageMode('drive')}
          >
            رابط Google Drive
          </MasarButton>
        </div>

        {storageMode === 'upload' ? (
          <MasarDropzone
            label="إرفاق نسخة جديدة من الرسالة"
            accept=".pdf"
            selectedFileName={selectedFile?.name ?? null}
            selectedFileSize={selectedFile ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB` : undefined}
            onFileSelect={(f) => setSelectedFile({ name: f.name, size: Math.max(1024, f.size) })}
            onClear={() => setSelectedFile(null)}
          />
        ) : (
          <div className="space-y-2.5">
            <MasarInput
              label="اسم ملف النسخة"
              value={driveFileName}
              onChange={(e) => setDriveFileName(e.target.value)}
              placeholder="مثال: thesis-chapter3-v2.pdf"
            />
            <MasarInput
              label="رابط Google Drive"
              value={driveUrl}
              onChange={(e) => setDriveUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/..."
            />
          </div>
        )}

        {versionError && <MasarNotice tone="full-cap">{versionError}</MasarNotice>}
        {versionNotice && <MasarNotice tone="available">{versionNotice}</MasarNotice>}

        <MasarButton
          type="button"
          fullWidth
          disabled={
            addVersion.isPending ||
            (storageMode === 'upload'
              ? !selectedFile
              : !driveFileName.trim() || !driveUrl.trim())
          }
          onClick={handleUploadVersion}
          leadingIcon={<Upload className="h-4 w-4" strokeWidth={1.6} />}
        >
          {addVersion.isPending ? 'جاري حفظ النسخة...' : 'اعتماد وإرفاق النسخة الجديدة'}
        </MasarButton>

        <div className="space-y-2 border-t border-divider pt-3">
          {loadingVersions ? (
            <p className="text-body-sm text-on-surface-muted">جاري تحميل النسخ...</p>
          ) : versions.length === 0 ? (
            <p className="text-body-sm text-on-surface-muted">لم تُرفع أي نسخ لهذه الرسالة بعد.</p>
          ) : (
            versions.map((ver) => (
              <div key={ver.id} className="bg-[#D4D8DF] p-px masar-chamfer-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFFFF] px-3 py-2.5 masar-chamfer-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.6} />
                    <div className="min-w-0">
                      <p className="truncate text-body-sm font-semibold text-on-surface">{ver.fileName}</p>
                      <p className="text-label-sm text-on-surface-muted">
                        {Math.max(1, Math.round(ver.fileSizeBytes / 1024))} KB · {formatArabicDate(ver.uploadedAt)}
                      </p>
                    </div>
                  </div>
                  <MasarBadge tone="info">v{ver.versionNumber}</MasarBadge>
                </div>
              </div>
            ))
          )}
        </div>
      </MasarCard>

      <MasarCard chamfer="md" innerClassName="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider pb-3">
          <div>
            <h2 className="font-title text-title-md font-semibold text-on-surface">الملاحظات العلمية المرتبطة بالصفحات</h2>
            <p className="text-label-sm text-on-surface-muted">تعليقات المشرف والردود المرقمة برقم الصفحة والنسخة</p>
          </div>
          <MasarBadge tone="near-cap">{comments.filter((c) => c.status === 'open').length} مفتوحة</MasarBadge>
        </div>

        <MasarForm onSubmit={handleSubmitComment} errorCount={Object.keys(commentFieldErrors).length} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MasarSelect
              label="النسخة المستهدفة"
              required
              value={selectedVersionId || versions[versions.length - 1]?.id || ''}
              onChange={setSelectedVersionId}
              options={versionOptions}
              placeholder="اختر النسخة..."
              error={commentFieldErrors.versionId}
            />
            <MasarInput
              label="رقم الصفحة / المرجع"
              required
              value={pageRef}
              onChange={(e) => setPageRef(e.target.value)}
              placeholder="مثال: ص 18"
              error={commentFieldErrors.pageRef}
            />
          </div>
          <MasarTextarea
            label="نص الملاحظة العلمية"
            required
            rows={2}
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            placeholder="أضف توجيهك العلمي أو ردك على التعديل المطلوب..."
            error={commentFieldErrors.body}
          />
          {commentError && <MasarNotice tone="full-cap">{commentError}</MasarNotice>}
          <MasarButton
            type="submit"
            fullWidth
            variant="secondary"
            disabled={addComment.isPending || versions.length === 0}
            leadingIcon={<MessageSquarePlus className="h-4 w-4" strokeWidth={1.6} />}
          >
            {addComment.isPending ? 'جاري النشر...' : 'إضافة ملاحظة علمية'}
          </MasarButton>
        </MasarForm>

        <div className="space-y-2 border-t border-divider pt-3">
          {loadingComments ? (
            <p className="text-body-sm text-on-surface-muted">جاري تحميل الملاحظات...</p>
          ) : comments.length === 0 ? (
            <p className="text-body-sm text-on-surface-muted">لا توجد ملاحظات مسجلة حتى الآن.</p>
          ) : (
            comments.map((cmt) => {
              const verNum = versionNumberMap.get(cmt.versionId);
              const isResolved = cmt.status === 'resolved';
              return (
                <div key={cmt.id} className="bg-[#D4D8DF] p-px masar-chamfer-sm">
                  <div className="space-y-2 bg-[#FFFFFF] p-3 masar-chamfer-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <MasarBadge tone="info">{cmt.pageRef}</MasarBadge>
                        {verNum && <MasarBadge tone="neutral">v{verNum}</MasarBadge>}
                        <MasarBadge tone={isResolved ? 'available' : 'near-cap'}>
                          {isResolved ? 'تمت المعالجة' : 'مفتوحة'}
                        </MasarBadge>
                      </div>
                      {canResolveComments && (
                        <MasarButton
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={toggleComment.isPending}
                          onClick={() => toggleComment.mutate({ thesisId, commentId: cmt.id })}
                          leadingIcon={
                            isResolved ? (
                              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                            )
                          }
                        >
                          {isResolved ? 'إعادة فتح' : 'تحديد كمعالجة'}
                        </MasarButton>
                      )}
                    </div>
                    <p className="text-body-sm text-on-surface">{cmt.body}</p>
                    <p className="text-label-sm text-on-surface-muted">
                      {cmt.authorName ?? 'عضو أكاديمي'} · {formatArabicDate(cmt.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </MasarCard>
    </div>
  );
}
