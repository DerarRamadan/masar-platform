import * as React from 'react';
import { cn } from '@/lib/utils';

export interface MasarFormProps extends Omit<React.FormHTMLAttributes<HTMLFormElement>, 'onSubmit'> {
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  allowEnterSubmit?: boolean;
  showRequiredLegend?: boolean;
  errorCount?: number;
}

export function focusFirstInvalidField(form: HTMLFormElement | null): void {
  if (!form) return;
  const firstInvalid = form.querySelector<HTMLElement>(
    '[aria-invalid="true"], [data-invalid="true"]'
  );
  if (firstInvalid) {
    firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (typeof firstInvalid.focus === 'function') {
      firstInvalid.focus({ preventScroll: true });
    }
  }
}

export const MasarForm = React.forwardRef<HTMLFormElement, MasarFormProps>(
  (
    {
      children,
      className,
      onSubmit,
      onKeyDown,
      allowEnterSubmit = false,
      showRequiredLegend = false,
      errorCount = 0,
      noValidate = true,
      ...rest
    },
    ref
  ) => {
    const internalRef = React.useRef<HTMLFormElement | null>(null);

    const mergedRef = React.useCallback(
      (node: HTMLFormElement | null) => {
        internalRef.current = node;
        if (typeof ref === 'function') {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    React.useEffect(() => {
      if (errorCount > 0) {
        const timer = window.setTimeout(() => {
          focusFirstInvalidField(internalRef.current);
        }, 20);
        return () => window.clearTimeout(timer);
      }
      return undefined;
    }, [errorCount]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
      if (e.key === 'Enter' && !allowEnterSubmit) {
        const target = e.target as HTMLElement | null;
        if (target) {
          const tag = target.tagName;
          const isTextarea = tag === 'TEXTAREA';
          const isButton = tag === 'BUTTON' || target.getAttribute('role') === 'button';
          const isSubmitInput =
            tag === 'INPUT' && (target as HTMLInputElement).type === 'submit';
          if (!isTextarea && !isButton && !isSubmitInput) {
            e.preventDefault();
          }
        }
      }
      onKeyDown?.(e);
    };

    const handleSubmit: React.FormEventHandler<HTMLFormElement> = (e) => {
      onSubmit(e);
      window.setTimeout(() => {
        focusFirstInvalidField(internalRef.current);
      }, 30);
    };

    return (
      <form
        ref={mergedRef}
        noValidate={noValidate}
        onKeyDown={handleKeyDown}
        onSubmit={handleSubmit}
        className={cn('space-y-4', className)}
        {...rest}
      >
        {showRequiredLegend && (
          <p className="text-[11px] font-medium text-on-surface-muted">
            <span className="me-1 font-bold text-[#B91C1C]" aria-hidden="true">
              *
            </span>
            الحقول المشار إليها بعلامة النجمة مطلوبة
          </p>
        )}
        {children}
      </form>
    );
  }
);
MasarForm.displayName = 'MasarForm';
