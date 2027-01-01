import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { useDismiss } from '@/hooks/useDismiss';
import { t } from '@/i18n/t';

// The side sheet one transaction opens in, whatever it is: a menu with
// Delete (asked about first), the transaction's icon, name and date over its
// fields, in its category's colour.
export function DetailSheet({ accent, icon, heading, subheading, deleteLabel, confirmMessage, onDelete, onClose, children }: {
  accent?: string;
  icon: ReactNode;
  heading: string;
  subheading: string;
  /** e.g. "Delete entry"; no menu without `onDelete`. */
  deleteLabel?: string;
  confirmMessage?: string;
  onDelete?: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useDismiss(menu, useCallback(() => setMenuOpen(false), []), menuOpen);

  return (
    <>
      <Modal
        title={t('Transaction detail')} onClose={onClose} placement="side" maxWidth={SIDE_PANEL_WIDTH} accent={accent}
        actions={onDelete && (
          <div ref={menu} className="relative">
            <IconButton icon="more" label={t('More actions')} onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} className="size-9 text-fg [&_svg]:size-6 [&_svg]:stroke-[3]" />
            {menuOpen && (
              <div role="menu" className="absolute top-full right-0 z-10 mt-1 w-48 rounded-control border border-line-strong bg-raised p-1 shadow-pop">
                <button
                  type="button" role="menuitem" onClick={() => { setMenuOpen(false); setConfirming(true); }}
                  className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm text-danger hover:bg-line-strong"
                >
                  <Icon name="trash" className="size-4" /> {deleteLabel ?? t('Delete')}
                </button>
              </div>
            )}
          </div>
        )}
      >
        <div className="space-y-3 px-5 pb-6 sm:px-6">
          <div className="flex flex-col items-center pb-3 text-center">
            {icon}
            <p className="mt-3 text-lg font-semibold text-fg">{heading}</p>
            <p className="text-sm text-fg-muted first-letter:uppercase">{subheading}</p>
          </div>
          {children}
        </div>
      </Modal>

      {confirming && onDelete && (
        <ConfirmDialog
          message={confirmMessage ?? t('Delete this? It can’t be undone.')} confirmLabel={t('Delete')}
          onConfirm={() => { setConfirming(false); onDelete(); }} onCancel={() => setConfirming(false)}
        />
      )}
    </>
  );
}
