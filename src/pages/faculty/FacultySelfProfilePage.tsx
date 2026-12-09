import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  MasarCard,
  MasarDisplayPreferencesCard,
  MasarPageHeader,
  MasarPasswordSecurityCard,
  MasarPersonalDocumentsCard,
  MasarPersonalInfoForm,
  MasarProfileOverviewCard,
  MasarProfileSectionTabs,
  type ProfileSectionKey,
} from '@/components/masar';
import { NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import {
  useAddUserDocument,
  useChangeUserPassword,
  useRemoveUserDocument,
  useSystemSettings,
  useUpdateUserPreferences,
  useUpdateUserProfile,
  useUserDocuments,
  useUserPreferences,
  useUserProfile,
} from '@/hooks/queries/useMasarQueries';
import { useUiStore } from '@/stores/useUiStore';

export function FacultySelfProfilePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeUserId = useUiStore((s) => s.activeUserId);
  const fontScale = useUiStore((s) => s.fontScale);
  const setFontScale = useUiStore((s) => s.setFontScale);

  const tabParam = searchParams.get('tab');
  const initialTab: ProfileSectionKey =
    tabParam === 'documents' || tabParam === 'security' || tabParam === 'preferences'
      ? tabParam
      : 'info';
  const [activeTab, setActiveTab] = useState<ProfileSectionKey>(initialTab);

  useEffect(() => {
    if (tabParam === 'documents' || tabParam === 'security' || tabParam === 'preferences' || tabParam === 'info') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const safeUserId = activeUserId ?? '';
  const { data: profile, isPending } = useUserProfile(safeUserId);
  const { data: documents = [] } = useUserDocuments(safeUserId);
  const { data: preferences } = useUserPreferences(safeUserId);
  const { data: settings } = useSystemSettings();

  const updateProfile = useUpdateUserProfile();
  const changePassword = useChangeUserPassword();
  const addDocument = useAddUserDocument();
  const removeDocument = useRemoveUserDocument();
  const updatePrefs = useUpdateUserPreferences();

  const nationalCap = settings?.nationalSupervisionCap ?? NATIONAL_SUPERVISION_CAP;

  const handleTabChange = (next: ProfileSectionKey) => {
    setActiveTab(next);
    setSearchParams(next === 'info' ? {} : { tab: next }, { replace: true });
  };

  if (isPending || !profile) {
    return (
      <MasarCard chamfer="md">
        <p className="py-10 text-center text-body-sm text-on-surface-muted">
          جاري تحميل بيانات الملف الشخصي...
        </p>
      </MasarCard>
    );
  }

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="الحساب الجامعي وإعدادات الوصول"
        title="ملفي الشخصي وبياناتي"
        subtitle="إدارة البيانات الشخصية والأكاديمية، أمان الحساب، المستندات المرفوعة، وتفضيلات القراءة والخط"
      />

      <MasarProfileOverviewCard profile={profile} nationalCap={nationalCap} />

      <MasarProfileSectionTabs activeTab={activeTab} onChange={handleTabChange} />

      {activeTab === 'info' && (
        <MasarPersonalInfoForm
          key={profile.userId}
          profile={profile}
          nationalCap={nationalCap}
          isSaving={updateProfile.isPending}
          onSave={async (payload) => {
            await updateProfile.mutateAsync({ userId: profile.userId, ...payload });
          }}
        />
      )}

      {activeTab === 'security' && (
        <MasarPasswordSecurityCard
          isPending={changePassword.isPending}
          onChangePassword={async (payload) => {
            await changePassword.mutateAsync({ userId: profile.userId, ...payload });
          }}
        />
      )}

      {activeTab === 'documents' && (
        <MasarPersonalDocumentsCard
          documents={documents}
          onUploadFile={(file) => {
            const kb = Math.max(1, Math.round(file.size / 1024));
            addDocument.mutate({
              userId: profile.userId,
              title: file.name.replace(/\.[^.]+$/, ''),
              category: 'مستند مرفوع',
              fileName: file.name,
              sizeLabel: `${kb} KB`,
            });
          }}
          onDeleteDocument={(docId) => removeDocument.mutate({ userId: profile.userId, docId })}
        />
      )}

      {activeTab === 'preferences' && (
        <MasarDisplayPreferencesCard
          fontScale={fontScale}
          preferences={preferences}
          onFontScaleChange={(scale) => {
            setFontScale(scale, profile.userId);
            updatePrefs.mutate({ userId: profile.userId, fontScale: scale });
          }}
          onTogglePreference={(key, val) => {
            updatePrefs.mutate({ userId: profile.userId, [key]: val });
          }}
        />
      )}
    </div>
  );
}

export default FacultySelfProfilePage;