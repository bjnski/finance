import { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { t } from '@/i18n/t';

// Offers to reload when a new version of the app has been downloaded. It
// never reloads by itself while in use (something may be half typed): it
// looks for a new version whenever the app comes back to the screen, and
// switches to one that's waiting when the app is put away.
export function UpdatePrompt() {
  const registration = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, r) => { registration.current = r; } });

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void registration.current?.update().catch(() => {});
      else if (needRefresh) void updateServiceWorker(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [needRefresh, updateServiceWorker]);

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-dock left-1/2 z-50 w-full max-w-sm -translate-x-1/2 px-4 lg:bottom-6">
      <div className="flex items-center gap-3 rounded-card border border-line-strong bg-raised px-4 py-3 shadow-pop">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
          <Icon name="repeat" className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-fg">{t('Update available')}</p>
          <p className="text-xs text-fg-muted">{t('Tap to get the latest version')}</p>
        </div>
        <Button size="sm" onClick={() => updateServiceWorker(true)}>{t('Update')}</Button>
      </div>
    </div>
  );
}
