import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { QuickAddForm } from '@/components/QuickAddForm';
import { t } from '@/i18n/t';

type FormProps = Parameters<typeof QuickAddForm>[0];

// The "New entry" sheet: the form, washed in the colour of what's being
// added. Closing it with something filled in asks first.
export function NewEntrySheet({ month, initialCategoryId, onAddIncome, onAddTransfer, onClose }: Pick<FormProps, 'month' | 'initialCategoryId' | 'onAddIncome' | 'onAddTransfer'> & {
  onClose: () => void;
}) {
  const [accent, setAccent] = useState<string | undefined>(undefined);
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  return (
    <>
      <Modal title={t('New entry')} onClose={() => (dirty ? setConfirmDiscard(true) : onClose())} placement="side" maxWidth={SIDE_PANEL_WIDTH} accent={accent}>
        <QuickAddForm
          month={month} initialCategoryId={initialCategoryId} onAddIncome={onAddIncome} onAddTransfer={onAddTransfer}
          onAccentChange={setAccent} onDirtyChange={setDirty} onRecorded={onClose}
        />
      </Modal>
      {confirmDiscard && (
        <ConfirmDialog
          message={t('Discard this entry? What you’ve filled in will be lost.')}
          confirmLabel={t('Discard')} cancelLabel={t('Keep editing')}
          onConfirm={onClose} onCancel={() => setConfirmDiscard(false)}
        />
      )}
    </>
  );
}
