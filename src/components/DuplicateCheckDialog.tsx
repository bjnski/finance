import { useEffect } from 'react';
import { formatMKD } from '@/utils/format';
import type { Reason } from '@/utils/reconcile';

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
  reasons?: Reason[]; // how amount, date and description compare
  onDismiss: () => void;
}

const MARK = { yes: '✓', partly: '~', no: '✗' } as const;
const MARK_COLOR = { yes: 'text-credit', partly: 'text-caution', no: 'text-debit' } as const;

export function ReasonList({ reasons, compact = false }: { reasons: Reason[]; compact?: boolean }) {
  return (
    <ul className={compact ? 'flex flex-wrap gap-x-3 gap-y-0.5' : 'space-y-1'}>
      {reasons.map((r) => (
        <li key={r.label} className={`flex items-baseline gap-1.5 ${compact ? 'text-[11px]' : 'text-xs'} text-ink`}>
          <span className={`font-mono font-semibold ${MARK_COLOR[r.verdict]}`} aria-label={r.verdict}>{MARK[r.verdict]}</span>
          {r.label}
        </li>
      ))}
    </ul>
  );
}

const formatDate = (iso: string) => iso.split('-').reverse().join('.');

// Two entries side by side, so the user can say whether they're the same purchase.
export function DuplicateCheckDialog({ question, left, right, actions, progress, reasons, onDismiss }: DuplicateCheckDialogProps) {
  useEffect(() => {
    // Escape closes only this popup: caught in the capture phase and stopped,
    // so the import screen underneath doesn't close (and lose its state) too.
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onDismiss();
    };
    document.addEventListener('keydown', handler, true);
    return () => document.removeEventListener('keydown', handler, true);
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

        {reasons && reasons.length > 0 && (
          <div className="mb-5 border-t border-rule pt-3">
            <p className="eyebrow mb-1.5">How they compare</p>
            <ReasonList reasons={reasons} />
          </div>
        )}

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
