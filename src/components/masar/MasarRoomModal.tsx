import { useEffect, useState } from 'react';
import * as Checkbox from '@radix-ui/react-checkbox';
import * as Dialog from '@radix-ui/react-dialog';
import { Building2, Check, X } from 'lucide-react';
import type { DefenseRoom } from '@/domain/schemas';
import {
  createCoordinatorRoomSchema,
  formatZodErrorToArabic,
  updateCoordinatorRoomSchema,
} from '@/domain/validation';
import {
  useCreateCoordinatorRoom,
  useUpdateCoordinatorRoom,
} from '@/hooks/queries/useMasarQueries';
import { extractArabicErrorMessage, MasarApiError } from '@/lib/apiErrors';
import { MasarForm } from './MasarForm';
import { MasarInput } from './MasarInputs';
import { MasarButton, MasarNotice } from './MasarPrimitives';

export interface MasarRoomModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingRoom?: DefenseRoom | null;
}

export function MasarRoomModal({
  open,
  onOpenChange,
  editingRoom = null,
}: MasarRoomModalProps) {
  const createRoom = useCreateCoordinatorRoom();
  const updateRoom = useUpdateCoordinatorRoom();
  const isEdit = Boolean(editingRoom);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [building, setBuilding] = useState('مبنى كلية تقنية المعلومات');
  const [capacity, setCapacity] = useState('30');
  const [hasProjector, setHasProjector] = useState(true);
  const [hasVideoConf, setHasVideoConf] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setFieldErrors({});
    if (editingRoom) {
      setCode(editingRoom.code ?? editingRoom.id);
      setName(editingRoom.name);
      setBuilding(editingRoom.building);
      setCapacity(String(editingRoom.capacity));
      setHasProjector(editingRoom.hasProjector);
      setHasVideoConf(editingRoom.hasVideoConf);
      setIsAvailable(editingRoom.status === 'available');
    } else {
      setCode('');
      setName('');
      setBuilding('مبنى كلية تقنية المعلومات');
      setCapacity('30');
      setHasProjector(true);
      setHasVideoConf(false);
      setIsAvailable(true);
    }
  }, [open, editingRoom]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    const numericCapacity = Number.parseInt(capacity, 10);

    if (isEdit && editingRoom) {
      const parsed = updateCoordinatorRoomSchema.safeParse({
        code,
        name,
        building,
        capacity: Number.isNaN(numericCapacity) ? 0 : numericCapacity,
        hasProjector,
        hasVideoConf,
        isAvailable,
      });
      if (!parsed.success) {
        const formatted = formatZodErrorToArabic(parsed.error);
        setFieldErrors(formatted.fieldErrors);
        setFormError(formatted.message);
        return;
      }
      updateRoom.mutate(
        { id: editingRoom.id, ...parsed.data },
        {
          onSuccess: () => onOpenChange(false),
          onError: (err) => {
            if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
            setFormError(extractArabicErrorMessage(err, 'تعذر تحديث بيانات قاعة المناقشة.'));
          },
        }
      );
      return;
    }

    const parsed = createCoordinatorRoomSchema.safeParse({
      code,
      name,
      building,
      capacity: Number.isNaN(numericCapacity) ? 0 : numericCapacity,
      hasProjector,
      hasVideoConf,
      isAvailable,
    });
    if (!parsed.success) {
      const formatted = formatZodErrorToArabic(parsed.error);
      setFieldErrors(formatted.fieldErrors);
      setFormError(formatted.message);
      return;
    }

    createRoom.mutate(parsed.data, {
      onSuccess: () => onOpenChange(false),
      onError: (err) => {
        if (err instanceof MasarApiError) setFieldErrors(err.fieldErrors);
        setFormError(extractArabicErrorMessage(err, 'تعذر إضافة قاعة المناقشة.'));
      },
    });
  };

  const pending = createRoom.isPending || updateRoom.isPending;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-on-surface/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed start-1/2 top-1/2 z-50 max-h-[90vh] w-[min(94vw,540px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rtl:translate-x-1/2">
          <div className="bg-[#D4D8DF] p-px shadow-card masar-chamfer-lg">
            <div className="space-y-4 bg-[#FFFFFF] p-6 masar-chamfer-lg">
              <div className="flex items-center justify-between border-b border-divider pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" strokeWidth={1.6} />
                  <Dialog.Title className="font-title text-title-md font-semibold text-on-surface">
                    {isEdit ? 'تعديل بيانات قاعة المناقشة' : 'إضافة قاعة مناقشة جديدة'}
                  </Dialog.Title>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="إغلاق النافذة"
                    className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[3px] text-on-surface-muted hover:bg-surface-hover"
                  >
                    <X className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </Dialog.Close>
              </div>

              <MasarForm
                onSubmit={handleSubmit}
                showRequiredLegend
                errorCount={Object.keys(fieldErrors).length}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <MasarInput
                    label="رمز القاعة"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="D401"
                    error={fieldErrors.code}
                  />
                  <MasarInput
                    label="السعة (عدد المقاعد)"
                    required
                    inputMode="numeric"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    error={fieldErrors.capacity}
                  />
                </div>

                <MasarInput
                  label="اسم القاعة"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="قاعة المناقشات الذكية D401"
                  error={fieldErrors.name}
                />

                <MasarInput
                  label="المبنى"
                  required
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  error={fieldErrors.building}
                />

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    { label: 'جهاز عرض', checked: hasProjector, onChange: setHasProjector },
                    { label: 'مناقشة مرئية', checked: hasVideoConf, onChange: setHasVideoConf },
                    { label: 'متاحة للجدولة', checked: isAvailable, onChange: setIsAvailable },
                  ].map((item) => (
                    <label key={item.label} className="flex min-h-[44px] cursor-pointer items-center gap-2 text-body-sm text-on-surface">
                      <Checkbox.Root
                        checked={item.checked}
                        onCheckedChange={(v) => item.onChange(Boolean(v))}
                        className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[3px] border border-input-border bg-[#FFFFFF] text-on-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary"
                      >
                        <Checkbox.Indicator>
                          <Check className="h-3 w-3" strokeWidth={2.2} />
                        </Checkbox.Indicator>
                      </Checkbox.Root>
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>

                {formError && <MasarNotice tone="full-cap">{formError}</MasarNotice>}

                <div className="flex flex-wrap justify-end gap-2 border-t border-divider pt-3">
                  <MasarButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                    إلغاء
                  </MasarButton>
                  <MasarButton type="submit" variant="primary" disabled={pending}>
                    {pending ? 'جارٍ الحفظ...' : isEdit ? 'حفظ التعديلات' : 'إضافة القاعة'}
                  </MasarButton>
                </div>
              </MasarForm>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
