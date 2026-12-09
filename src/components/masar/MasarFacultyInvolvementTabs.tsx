import { cn } from '@/lib/utils';

export type FacultyInvolvementTab = 'supervised' | 'committee';

export interface MasarFacultyInvolvementTabsProps {
  value: FacultyInvolvementTab;
  onChange: (next: FacultyInvolvementTab) => void;
  supervisedCount: number;
  committeeCount: number;
  className?: string;
}

export function MasarFacultyInvolvementTabs({
  value,
  onChange,
  supervisedCount,
  committeeCount,
  className,
}: MasarFacultyInvolvementTabsProps) {
  const tabs: Array<{ id: FacultyInvolvementTab; label: string; count: number }> = [
    { id: 'supervised', label: 'طلابي تحت الإشراف', count: supervisedCount },
    { id: 'committee', label: 'لجان المناقشة المشارك بها', count: committeeCount },
  ];

  return (
    <div
      role="tablist"
      aria-label="تصفية الرسائل حسب الدور الأكاديمي"
      className={cn('inline-flex flex-wrap gap-2', className)}
    >
      {tabs.map((tab) => {
        const active = value === tab.id;
        return (
          <div
            key={tab.id}
            className={cn(
              'p-px masar-chamfer-sm transition-colors',
              active ? 'bg-primary' : 'bg-[#D4D8DF]'
            )}
          >
            <button
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={cn(
                'inline-flex min-h-[44px] items-center gap-2 px-4 py-2 text-label-lg font-semibold masar-chamfer-sm transition-colors',
                active
                  ? 'masar-btn-primary bg-[#003B8E] text-white'
                  : 'bg-[#FFFFFF] text-on-surface hover:bg-surface-hover'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'rounded-[3px] px-1.5 py-0.5 font-mono text-label-sm tabular-nums',
                  active ? 'bg-white/20 text-white' : 'bg-surface-subtle text-on-surface-muted'
                )}
              >
                {tab.count}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
