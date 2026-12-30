import { useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { QuickAddForm } from '@/components/QuickAddForm';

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
      <Modal title="New entry" onClose={() => (dirty ? setConfirmDiscard(true) : onClose())} placement="side" maxWidth={SIDE_PANEL_WIDTH} accent={accent}>
        <QuickAddForm
          month={month} initialCategoryId={initialCategoryId} onAddIncome={onAddIncome} onAddTransfer={onAddTransfer}
          onAccentChange={setAccent} onDirtyChange={setDirty} onRecorded={onClose}
        />
      </Modal>
      {confirmDiscard && (
        <ConfirmDialog
          message="Discard this entry? What you’ve filled in will be lost."
          confirmLabel="Discard" cancelLabel="Keep editing"
          onConfirm={onClose} onCancel={() => setConfirmDiscard(false)}
        />
      )}
    </>
  );
}
