import { Link, useParams } from 'react-router';
import { AlertCircle, CalendarCheck, MapPin } from 'lucide-react';
import {
  MasarBadge,
  MasarCard,
  MasarExaminerForm19Card,
  PublicPortalLayout,
} from '@/components/masar';
import { useExaminerInvite, useSubmitExaminerDecision } from '@/hooks/queries/useMasarQueries';
import { formatArabicDate } from '@/lib/utils';

export function ExternalExaminerPortalPage() {
  const { token } = useParams();
  const { data: invite, isLoading } = useExaminerInvite(token);
  const submitMutation = useSubmitExaminerDecision();

  if (isLoading) {
    return (
      <PublicPortalLayout portalBadge="بوابة الممتحن الخارجي — نموذج 19/22">
        <MasarCard>
          <p className="text-body-md text-on-surface-muted">جارٍ تحميل دعوة لجنة المناقشة...</p>
        </MasarCard>
      </PublicPortalLayout>
    );
  }

  if (!invite || !token) {
    return (
      <PublicPortalLayout portalBadge="بوابة الممتحن الخارجي — نموذج 19/22">
        <MasarCard>
          <div className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-2 text-status-full-cap">
              <AlertCircle className="h-5 w-5" strokeWidth={1.6} />
              <h1 className="font-headline text-headline-md text-on-surface">
                دعوة المناقشة غير صالحة أو منتهية
              </h1>
            </div>
            <Link to="/login" className="text-label-md font-medium text-primary underline">
              العودة لتسجيل الدخول
            </Link>
          </div>
        </MasarCard>
      </PublicPortalLayout>
    );
  }

  const isConfirmed = invite.committee.externalExaminerStatus !== 'pending';

  return (
    <PublicPortalLayout
      portalBadge="بوابة الممتحن الخارجي — نموذج 19/22"
      portalSubtitle={`${invite.committee.externalExaminerName} · ${invite.committee.externalExaminerUniversity}`}
    >
      <div className="space-y-6">
        <MasarCard chamfer="lg">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                {invite.thesisCode}
              </span>
              <MasarBadge tone={isConfirmed ? 'available' : 'info'}>
                {isConfirmed ? 'تم تأكيد المشاركة' : 'دعوة بانتظار التأكيد (نموذج 19)'}
              </MasarBadge>
            </div>
            <h1 className="font-headline text-headline-md text-on-surface">
              {invite.thesisTitle}
            </h1>
            <dl className="grid grid-cols-1 gap-3 border-t border-divider pt-4 sm:grid-cols-2">
              <div>
                <dt className="text-label-sm text-on-surface-muted">الطالب</dt>
                <dd className="text-body-sm font-semibold text-on-surface">{invite.studentName}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-on-surface-muted">المشرف العلمي</dt>
                <dd className="text-body-sm font-semibold text-on-surface">
                  {invite.supervisorName}
                </dd>
              </div>
              <div>
                <dt className="text-label-sm text-on-surface-muted">رئيس اللجنة</dt>
                <dd className="text-body-sm text-on-surface">{invite.chairName}</dd>
              </div>
              <div>
                <dt className="text-label-sm text-on-surface-muted">الممتحن الداخلي</dt>
                <dd className="text-body-sm text-on-surface">{invite.internalExaminerName}</dd>
              </div>
            </dl>
          </div>
        </MasarCard>

        {invite.scheduledSlot && (
          <MasarCard>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CalendarCheck className="h-5 w-5 text-primary" strokeWidth={1.6} />
                <div>
                  <p className="text-title-sm font-semibold text-on-surface">
                    الموعد المجدول: {formatArabicDate(invite.scheduledSlot.date)}
                  </p>
                  <p className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                    {invite.scheduledSlot.startTime} — {invite.scheduledSlot.endTime}
                  </p>
                </div>
              </div>
              {invite.room && (
                <MasarBadge tone="neutral">
                  <MapPin className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>
                    {invite.room.name} — {invite.room.building}
                  </span>
                </MasarBadge>
              )}
            </div>
          </MasarCard>
        )}

        <MasarExaminerForm19Card
          key={`${token}-${invite.committee.updatedAt}`}
          invite={invite}
          isPending={submitMutation.isPending}
          onSubmitDecision={async (payload) => {
            await submitMutation.mutateAsync({ token, ...payload });
          }}
        />
      </div>
    </PublicPortalLayout>
  );
}

export default ExternalExaminerPortalPage;
