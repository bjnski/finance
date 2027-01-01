import { Button } from '@/components/ui/Button';
import { onPage, useEscapeLayer } from '@/components/ui/layer';
import { t } from '@/i18n/t';

interface ConfirmDialogProps {
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
}

// A yes/no question over the current screen.
export function ConfirmDialog({
  message,
  confirmLabel = t('Confirm'),
  cancelLabel = t('Cancel'),
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEscapeLayer('confirm', onCancel);
  return onPage(
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-overlay/60 backdrop-blur-xs" onClick={onCancel} />
      <div role="alertdialog" aria-modal="true" className="relative w-full max-w-sm rounded-card bg-surface p-5 shadow-pop">
        <p className="mb-6 text-sm leading-relaxed text-fg">{message}</p>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>,
  );
}
