import { useEffect, useState } from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import * as Dialog from '@radix-ui/react-dialog';
import { Drawer as VaulDrawer } from 'vaul';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MasarSelect } from './MasarInputs';
import { MasarButton } from './MasarPrimitives';
import type { TableColumn } from './types';

export interface MasarQuotaBarProps {
  localCount: number;
  externalCount: number;
  maxQuota?: number;
  compact?: boolean;
  showLegend?: boolean;
  className?: string;
}

/**
 * 7-slot National Supervision Quota Bar (unchamfered 3px cells since < 32px):
 * - Solid ZU Royal Blue (`bg-primary`) for University of Zawia students
 * - Hatched Academic Gold (`.slot-external-hatched`) for external Libyan universities
 * - Empty subtle stone (`bg-surface-subtle`) for remaining capacity
 */
export function MasarQuotaBar({
  localCount,
  externalCount,
  maxQuota = 7,
  compact = false,
  showLegend = false,
  className,
}: MasarQuotaBarProps) {
  const safeLocal = Math.max(0, Math.min(maxQuota, localCount));
  const safeExternal = Math.max(0, Math.min(maxQuota - safeLocal, externalCount));
  const total = safeLocal + safeExternal;
  const isFull = total >= maxQuota;
  const isNearCap = !isFull && total >= maxQuota - 1;

  const slots = Array.from({ length: maxQuota }, (_, idx) => {
    if (idx < safeLocal) return 'local';
    if (idx < safeLocal + safeExternal) return 'external';
    return 'empty';
  });

  return (
    <div className={cn('space-y-1', className)}>
      <div className="flex items-center gap-2">
        <div
          className={cn(
            'grid flex-1 gap-1',
            compact ? 'min-w-[84px]' : 'min-w-[112px]'
          )}
          style={{ gridTemplateColumns: `repeat(${maxQuota}, minmax(0, 1fr))` }}
          aria-label={`نصاب الإشراف ${total} من ${maxQuota}`}
        >
          {slots.map((kind, i) => (
            <span
              key={i}
              className={cn(
                'block rounded-[3px] border',
                compact ? 'h-2' : 'h-2.5',
                kind === 'local' && 'border-primary bg-primary',
                kind === 'external' && 'border-gold-accent slot-external-hatched',
                kind === 'empty' && 'border-border bg-surface-subtle'
              )}
            />
          ))}
        </div>
        <span
          className={cn(
            'shrink-0 font-mono text-mono-sm font-semibold tabular-nums',
            isFull
              ? 'text-status-full-cap'
              : isNearCap
                ? 'text-status-near-cap'
                : 'text-on-surface'
          )}
        >
          {total}/{maxQuota}
        </span>
      </div>
      {showLegend && (
        <div className="flex flex-wrap items-center gap-3 text-label-sm text-on-surface-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-[3px] bg-primary" />
            <span>جامعة الزاوية ({safeLocal})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-[3px] border border-gold-accent slot-external-hatched" />
            <span>جامعات أخرى ({safeExternal})</span>
          </span>
        </div>
      )}
    </div>
  );
}

export interface MasarDataTableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  getRowId: (row: T) => string;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  onRowClick?: (row: T) => void;
  activeRowId?: string | null;
  emptyMessage?: string;
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  className?: string;
}

const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10 صفوف' },
  { value: '20', label: '20 صفاً' },
  { value: '50', label: '50 صفاً' },
];

export function MasarDataTable<T>({
  columns,
  data,
  getRowId,
  selectedIds,
  onSelectionChange,
  onRowClick,
  activeRowId,
  emptyMessage = 'لا توجد سجلات مطابقة لمعايير التصفية الحالية.',
  page,
  pageSize,
  totalCount,
  onPageChange,
  onPageSizeChange,
  className,
}: MasarDataTableProps<T>) {
  const selectable = Boolean(selectedIds && onSelectionChange);
  const selectedSet = new Set(selectedIds ?? []);

  const visibleIds = data.map(getRowId);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
  const someVisibleSelected =
    !allVisibleSelected && visibleIds.some((id) => selectedSet.has(id));

  const toggleAll = () => {
    if (!onSelectionChange) return;
    if (allVisibleSelected) {
      const next = (selectedIds ?? []).filter((id) => !visibleIds.includes(id));
      onSelectionChange(next);
    } else {
      const merged = Array.from(new Set([...(selectedIds ?? []), ...visibleIds]));
      onSelectionChange(merged);
    }
  };

  const toggleRow = (rowId: string) => {
    if (!onSelectionChange) return;
    if (selectedSet.has(rowId)) {
      onSelectionChange((selectedIds ?? []).filter((id) => id !== rowId));
    } else {
      onSelectionChange([...(selectedIds ?? []), rowId]);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalCount, page * pageSize);

  return (
    <div className={cn('bg-[#D4D8DF] p-px masar-chamfer-lg', className)}>
      <div className="overflow-hidden bg-[#FFFFFF] masar-chamfer-lg">
        {/* Mobile 390px Stacked-Card Fallback */}
        <div className="divide-y divide-divider md:hidden">
          {data.length === 0 ? (
            <div className="px-4 py-10 text-center text-body-sm text-on-surface-muted">{emptyMessage}</div>
          ) : (
            data.map((row) => {
              const rowId = getRowId(row);
              const isSelected = selectedSet.has(rowId);
              const isActive = activeRowId === rowId;
              return (
                <div
                  key={rowId}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    'flex flex-col gap-2 px-4 py-3.5 transition-colors duration-[120ms]',
                    onRowClick && 'cursor-pointer',
                    isActive ? 'bg-active-bg' : isSelected ? 'bg-active-bg/60' : 'bg-[#FFFFFF]'
                  )}
                >
                  {selectable && (
                    <div className="flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                      <span className="text-label-sm text-on-surface-muted">تحديد السجل</span>
                      <Checkbox.Root
                        checked={isSelected}
                        onCheckedChange={() => toggleRow(rowId)}
                        aria-label="تحديد الصف"
                        className="inline-flex h-11 w-11 items-center justify-center"
                      >
                        <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[3px] border border-input-border bg-[#FFFFFF] text-on-primary">
                          <Checkbox.Indicator>
                            <Check className="h-3 w-3 text-primary" strokeWidth={2.2} />
                          </Checkbox.Indicator>
                        </span>
                      </Checkbox.Root>
                    </div>
                  )}
                  {columns.map((col) => (
                    <div key={col.key} className="flex items-start justify-between gap-3 text-body-sm">
                      <span className="shrink-0 text-label-sm font-medium text-on-surface-muted">{col.header}</span>
                      <div className="min-w-0 text-end text-on-surface">{col.render(row)}</div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Data Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-b border-border bg-surface-subtle">
                {selectable && (
                  <th className="w-11 px-3 py-3 text-center">
                    <Checkbox.Root
                      checked={
                        allVisibleSelected
                          ? true
                          : someVisibleSelected
                            ? 'indeterminate'
                            : false
                      }
                      onCheckedChange={toggleAll}
                      aria-label="تحديد جميع الصفوف"
                      className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[3px] border border-input-border bg-[#FFFFFF] text-on-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary"
                    >
                      <Checkbox.Indicator>
                        <Check className="h-3 w-3" strokeWidth={2.2} />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                  </th>
                )}
                {columns.map((col) => (
                  <th
                    key={col.key}
                    style={col.width ? { width: col.width } : undefined}
                    className={cn(
                      'px-3 py-3 text-label-md font-semibold text-on-surface-muted whitespace-nowrap',
                      col.align === 'center'
                        ? 'text-center'
                        : col.align === 'end'
                          ? 'text-end'
                          : 'text-start'
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {data.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (selectable ? 1 : 0)}
                    className="px-4 py-12 text-center text-body-md text-on-surface-muted"
                  >
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                data.map((row) => {
                  const rowId = getRowId(row);
                  const isSelected = selectedSet.has(rowId);
                  const isActive = activeRowId === rowId;
                  return (
                    <tr
                      key={rowId}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn(
                        'h-[52px] transition-colors duration-[120ms]',
                        onRowClick && 'cursor-pointer',
                        isActive
                          ? 'bg-active-bg'
                          : isSelected
                            ? 'bg-active-bg/60'
                            : 'hover:bg-surface-hover/65'
                      )}
                    >
                      {selectable && (
                        <td
                          className="w-11 px-3 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Checkbox.Root
                            checked={isSelected}
                            onCheckedChange={() => toggleRow(rowId)}
                            aria-label="تحديد الصف"
                            className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[3px] border border-input-border bg-[#FFFFFF] text-on-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary"
                          >
                            <Checkbox.Indicator>
                              <Check className="h-3 w-3" strokeWidth={2.2} />
                            </Checkbox.Indicator>
                          </Checkbox.Root>
                        </td>
                      )}
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={cn(
                            'px-3 py-2.5 text-body-sm text-on-surface',
                            col.align === 'center'
                              ? 'text-center'
                              : col.align === 'end'
                                ? 'text-end'
                                : 'text-start'
                          )}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Bottom Navigation */}
        <div className="flex flex-col gap-3 border-t border-border bg-surface-subtle/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-body-sm text-on-surface-muted tabular-nums">
            عرض{' '}
            <span className="font-mono font-semibold text-on-surface">
              {startItem}–{endItem}
            </span>{' '}
            من{' '}
            <span className="font-mono font-semibold text-on-surface">
              {totalCount}
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {onPageSizeChange && (
              <div className="w-32">
                <MasarSelect
                  size="sm"
                  value={String(pageSize)}
                  onChange={(val) => onPageSizeChange(Number(val))}
                  options={PAGE_SIZE_OPTIONS}
                />
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <MasarButton
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                leadingIcon={<ChevronRight className="h-4 w-4" strokeWidth={1.6} />}
              >
                السابق
              </MasarButton>
              <span className="px-2 font-mono text-mono-sm text-on-surface-muted tabular-nums">
                {page} / {totalPages}
              </span>
              <MasarButton
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                trailingIcon={<ChevronLeft className="h-4 w-4" strokeWidth={1.6} />}
              >
                التالي
              </MasarButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface MasarFloatingBulkBarProps {
  selectedCount: number;
  onClear: () => void;
  actions: React.ReactNode;
  className?: string;
}

export function MasarFloatingBulkBar({
  selectedCount,
  onClear,
  actions,
  className,
}: MasarFloatingBulkBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div
      className={cn(
        'fixed inset-x-4 bottom-20 z-40 mx-auto max-w-2xl md:bottom-6',
        className
      )}
    >
      <div className="bg-primary p-px masar-chamfer-md popover-shadow">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFFFF] px-4 py-3 masar-chamfer-md">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-[3px] bg-primary px-2 font-mono text-mono-sm font-semibold text-on-primary tabular-nums">
              {selectedCount}
            </span>
            <span className="text-title-sm text-on-surface">
              عناصر محددة للإجراء الجماعي
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <button
              type="button"
              onClick={onClear}
              aria-label="إلغاء التحديد"
              className="flex h-9 w-9 items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover hover:text-on-surface"
            >
              <X className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface MasarDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isMobile;
}

/**
 * Dual-mode inspector:
 * - Desktop: 440px end-side (left in RTL) flat editorial inspector drawer
 * - Mobile (390px): Vaul bottom sheet with 16px chamfered top-left corner
 */
export function MasarDrawer({
  open,
  onOpenChange,
  title,
  subtitle,
  footer,
  children,
}: MasarDrawerProps) {
  const isMobile = useIsMobileViewport();

  if (isMobile) {
    return (
      <VaulDrawer.Root open={open} onOpenChange={onOpenChange}>
        <VaulDrawer.Portal>
          <VaulDrawer.Overlay className="fixed inset-0 z-50 bg-on-canvas/35" />
          <VaulDrawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col bg-[#D4D8DF] pt-px masar-chamfer-top-lg sheet-shadow focus:outline-none">
            <div className="flex max-h-[88vh] flex-col bg-[#FFFFFF] masar-chamfer-top-lg">
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-input-border" />
              <div className="flex items-start justify-between gap-3 border-b border-divider px-4 py-3.5">
                <div className="min-w-0">
                  <VaulDrawer.Title className="font-headline text-headline-md text-on-surface">
                    {title}
                  </VaulDrawer.Title>
                  {subtitle && (
                    <VaulDrawer.Description className="mt-0.5 text-body-sm text-on-surface-muted">
                      {subtitle}
                    </VaulDrawer.Description>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="إغلاق اللوحة"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
                >
                  <X className="h-4 w-4" strokeWidth={1.6} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
              {footer && (
                <div className="border-t border-divider bg-surface-subtle/60 px-4 py-3">
                  {footer}
                </div>
              )}
            </div>
          </VaulDrawer.Content>
        </VaulDrawer.Portal>
      </VaulDrawer.Root>
    );
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-on-canvas/25 transition-opacity duration-[200ms]" />
        <Dialog.Content className="fixed inset-y-0 end-0 z-50 flex w-full max-w-[440px] flex-col border-s border-border bg-[#FFFFFF] text-on-surface focus:outline-none">
          <div className="flex items-start justify-between gap-3 border-b border-divider px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="font-headline text-headline-md text-on-surface">
                {title}
              </Dialog.Title>
              {subtitle && (
                <Dialog.Description className="mt-0.5 text-body-sm text-on-surface-muted">
                  {subtitle}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="إغلاق اللوحة"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {footer && (
            <div className="border-t border-divider bg-surface-subtle/60 px-5 py-3.5">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
