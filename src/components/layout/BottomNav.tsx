import { PHONE_MORE_EXTRAS, PHONE_TABS, isOnScreen, screenOf, type View } from '@/navigation';
import { Icon, type IconName } from '@/components/ui/Icon';
import { t } from '@/i18n/t';

// The phone's floating tab bar: the main screens, and More for the rest.
// While `hidden` it slides below the screen; reaching it with the keyboard
// brings it back.
export function BottomNav({ view, onNavigate, onMore, hidden = false, onShow }: {
  view: View;
  onNavigate: (view: View) => void;
  onMore: () => void;
  hidden?: boolean;
  onShow?: () => void;
}) {
  // A screen opened from More lights up More, not the tab it hangs off on wide screens.
  const fromMore = PHONE_MORE_EXTRAS.includes(view);
  const inMore = fromMore || !PHONE_TABS.some((v) => isOnScreen(view, v));
  return (
    <nav
      aria-label={t('Screens')} onFocus={onShow}
      className={`fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex rounded-full border border-line bg-surface/90 p-1.5 shadow-pop backdrop-blur-md transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none lg:hidden ${
        hidden ? 'pointer-events-none translate-y-[calc(100%+1.5rem+env(safe-area-inset-bottom))] opacity-0' : ''
      }`}
    >
      {PHONE_TABS.map((v) => {
        const s = screenOf(v);
        return <Tab key={v} icon={s.icon} label={t(s.phoneLabel ?? s.label)} active={!fromMore && isOnScreen(view, v)} onClick={() => onNavigate(v)} />;
      })}
      <Tab icon="more" label={t('More')} active={inMore} onClick={onMore} />
    </nav>
  );
}

function Tab({ icon, label, active = false, onClick }: {
  icon: IconName; label: string; active?: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-2xs font-medium transition-colors ${
        active ? 'bg-raised text-accent' : 'text-fg-muted hover:text-fg'
      }`}
    >
      <Icon name={icon} className="size-5.5" strokeWidth={active ? 2.2 : 1.9} />
      {label}
    </button>
  );
}
