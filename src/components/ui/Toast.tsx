import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { ToastCtx, type ToastTone } from './toastContext';

const SHOW_MS = 3200;

interface Toast { id: number; message: string; tone: ToastTone }

// Holds the toasts for the app; one shows at a time, the newest wins.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const nextId = useRef(0);

  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    clearTimeout(timer.current);
    setToast({ id: ++nextId.current, message, tone });
    timer.current = setTimeout(() => setToast(null), SHOW_MS);
  }, []);

  return (
    <ToastCtx.Provider value={notify}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--spacing-dock)+env(safe-area-inset-bottom)+4.5rem)] z-[70] flex justify-center px-4 lg:bottom-6">
        {toast && (
          <div key={toast.id} role="status" className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-line-strong bg-raised px-4 py-2.5 text-sm font-medium text-fg shadow-pop">
            <Icon name={toast.tone === 'success' ? 'check' : 'close'} className={`size-4 ${toast.tone === 'success' ? 'text-success' : 'text-danger'}`} strokeWidth={2.5} />
            <span className="money">{toast.message}</span>
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}
