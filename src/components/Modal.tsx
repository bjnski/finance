import { useEffect, useId } from 'react';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

export function Modal({ title, onClose, children, maxWidth = 'max-w-2xl' }: ModalProps) {
  const titleId = useId();
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:p-4 sm:pt-16">
      <div className="absolute inset-0 bg-[#0E2B23]/45 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative bg-panel rounded-t-[22px] sm:rounded-2xl shadow-[0_-8px_40px_rgba(14,43,35,0.25)] sm:shadow-[0_20px_50px_rgba(14,43,35,0.28)] w-full ${maxWidth} max-h-[92vh] sm:max-h-[82vh] flex flex-col safe-bottom`}
      >
        <div aria-hidden className="sm:hidden mx-auto mt-2 h-1 w-10 rounded-full bg-rule-bold" />
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-rule">
          <h2 id={titleId} className="fig text-[22px] font-medium leading-tight text-ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full text-note hover:bg-ledgerbar transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin">{children}</div>
      </div>
    </div>
  );
}
