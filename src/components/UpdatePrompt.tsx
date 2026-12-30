import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';

// Offers to reload when a new version of the app has been downloaded.
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div className="fixed bottom-dock left-1/2 z-50 w-full max-w-sm -translate-x-1/2 px-4 lg:bottom-6">
      <div className="flex items-center gap-3 rounded-card border border-line-strong bg-raised px-4 py-3 shadow-pop">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
          <Icon name="repeat" className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-fg">Update available</p>
          <p className="text-xs text-fg-muted">Tap to get the latest version</p>
        </div>
        <Button size="sm" onClick={() => updateServiceWorker(true)}>Update</Button>
      </div>
    </div>
  );
}
