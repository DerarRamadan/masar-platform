import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  MasarBadge,
  MasarCard,
  MasarInlineTags,
  MasarInput,
  MasarPageHeader,
  MasarQuotaBar,
  MasarSelect,
  type SupervisorOption,
} from '@/components/masar';
import { MasarForm13Card } from '@/components/masar/MasarForm13Card';
import { getFacultyTotalLoad, NATIONAL_SUPERVISION_CAP } from '@/domain/rules';
import { useFacultyList } from '@/hooks/queries/useMasarQueries';
import { getArabicMonogram } from '@/lib/utils';
import { useUiStore } from '@/stores/useUiStore';

export function StudentAdvisorExplorerPage() {
  const activeUserId = useUiStore((s) => s.activeUserId);
  const { data: faculty = [] } = useFacultyList();

  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('all');

  const tagOptions = useMemo(() => {
    const tags = Array.from(new Set(faculty.flatMap((f) => f.specializations)));
    return [
      { value: 'all', label: 'كل التخصصات البحثية' },
      ...tags.map((t) => ({ value: t, label: t })),
    ];
  }, [faculty]);

  const filteredFaculty = useMemo(
    () =>
      faculty.filter((f) => {
        const q = search.trim().toLowerCase();
        const byText =
          !q ||
          f.fullName.toLowerCase().includes(q) ||
          f.specializations.some((s) => s.toLowerCase().includes(q));
        return byText && (tagFilter === 'all' || f.specializations.includes(tagFilter));
      }),
    [faculty, search, tagFilter]
  );

  const supervisorOptions: SupervisorOption[] = useMemo(
    () =>
      faculty.map((f) => ({
        id: f.id,
        name: f.fullName,
        academicRank: f.rank,
        specialization: f.specializations.join('، '),
        localActiveCount: f.localActiveCount,
        externalActiveCount: f.externalActiveCount,
        externalUniversities: f.externalUniversities,
        maxQuota: NATIONAL_SUPERVISION_CAP,
      })),
    [faculty]
  );

  return (
    <div className="space-y-6">
      <MasarPageHeader
        eyebrow="بوابة الطالب · نموذج 13"
        title="دليل المشرفين وخطة البحث (نموذج 13)"
        subtitle="استعرض النصاب الوطني 7/7 لأعضاء التدريس ورتّب رغباتك الثلاث (1-2-3) لإدراجها في حوض المطابقة الذكية"
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MasarInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو التخصص..."
              leadingIcon={<Search className="h-4 w-4" strokeWidth={1.6} />}
            />
            <MasarSelect value={tagFilter} onChange={setTagFilter} options={tagOptions} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredFaculty.slice(0, 8).map((member) => {
              const total = getFacultyTotalLoad(member);
              const tone = total >= 7 ? 'full-cap' : total === 6 ? 'near-cap' : 'available';
              return (
                <MasarCard key={member.id} chamfer="md" interactive className="h-full">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] bg-active-bg font-title text-title-md text-primary">
                        {getArabicMonogram(member.fullName)}
                      </span>
                      <div>
                        <p className="text-body-sm font-semibold text-on-surface">
                          {member.fullName}
                        </p>
                        <p className="text-label-sm text-on-surface-muted">{member.rank}</p>
                      </div>
                    </div>
                    <MasarBadge tone={tone}>{total >= 7 ? 'مكتمل 7/7' : 'متاح'}</MasarBadge>
                  </div>
                  <div className="mt-2">
                    <MasarInlineTags items={member.specializations} />
                  </div>
                  <div className="mt-3">
                    <MasarQuotaBar
                      localCount={member.localActiveCount}
                      externalCount={member.externalActiveCount}
                      compact
                    />
                  </div>
                </MasarCard>
              );
            })}
          </div>
        </div>
        <MasarForm13Card
          supervisorOptions={supervisorOptions}
          defaultStudentId={activeUserId ?? 'stu-01'}
          draftKey="masar_form13_draft_v1"
        />
      </div>
    </div>
  );
}

export default StudentAdvisorExplorerPage;
