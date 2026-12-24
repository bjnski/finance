import { useEffect } from 'react';
import { formatMKD } from '@/utils/format';

export interface DuplicateSide {
  label: string; // e.g. "Bank statement", "Already in the app"
  date: string; // "YYYY-MM-DD"
  amount: number;
  description: string;
  note?: string; // e.g. who added it
}

export interface DuplicateAction {
  label: string;
  onClick: () => void;
  primary?: boolean;
}

interface DuplicateCheckDialogProps {
  question: string;
  left: DuplicateSide;
  right: DuplicateSide;
  actions: DuplicateAction[];
  progress?: string; // e.g. "2 of 5"
  onDismiss: () => void;
}

const formatDate = (iso: string) => iso.split('-').reverse().join('.');

// Two entries side by side, so the user can say whether they're the same purchase.
export function DuplicateCheckDialog({ question, left, right, actions, progress, onDismiss }: DuplicateCheckDialogProps) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onDismiss(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onDismiss]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onDismiss} />
      <div role="dialog" aria-modal="true" className="relative bg-white rounded-md border border-rule-bold shadow-xl w-full max-w-lg p-5">
        <div className="flex items-baseline justify-between gap-3 mb-4">
          <p className="text-sm font-semibold text-ink leading-snug">{question}</p>
          {progress && <span className="eyebrow shrink-0">{progress}</span>}
        </div>

        <div className="grid grid-cols-2 gap-3 mb-5">
          {[left, right].map((side) => (
            <div key={side.label} className="border border-rule p-3 bg-paper min-w-0">
              <p className="eyebrow mb-2">{side.label}</p>
              <p className="font-mono text-lg font-semibold text-ink">{formatMKD(side.amount)}</p>
              <p className="font-mono text-xs text-ink-soft mt-0.5">{formatDate(side.date)}</p>
              <p className="text-sm text-ink mt-2 break-words">{side.description || <span className="text-ink-soft">No description</span>}</p>
              {side.note && <p className="text-xs text-ink-soft mt-1">{side.note}</p>}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 justify-end">
          {actions.map((action) => (
            <button
              key={action.label}
              onClick={action.onClick}
              className={
                action.primary
                  ? 'px-4 py-2 bg-ink hover:bg-black text-paper font-mono text-xs uppercase tracking-wider rounded-md transition-colors'
                  : 'px-4 py-2 border border-rule-bold text-ink hover:bg-ledgerbar font-mono text-xs uppercase tracking-wider rounded-md transition-colors'
              }
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
