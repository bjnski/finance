import { PHONE_TABS, isOnScreen, screenOf, type View } from '@/navigation';
import { Icon, type IconName } from '@/components/ui/Icon';

// The phone's floating tab bar: the main screens, and More for the rest.
export function BottomNav({ view, onNavigate, onMore, moreBadge }: {
  view: View;
  onNavigate: (view: View) => void;
  onMore: () => void;
  moreBadge: number;
}) {
  const inMore = !PHONE_TABS.includes(view);
  return (
    <nav
      aria-label="Screens"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex rounded-full border border-line bg-surface/90 p-1.5 shadow-pop backdrop-blur-md lg:hidden"
    >
      {PHONE_TABS.map((v) => {
        const s = screenOf(v);
        return <Tab key={v} icon={s.icon} label={s.phoneLabel ?? s.label} active={isOnScreen(view, v)} onClick={() => onNavigate(v)} />;
      })}
      <Tab icon="more" label="More" active={inMore} onClick={onMore} dot={moreBadge > 0} />
    </nav>
  );
}

function Tab({ icon, label, active = false, dot = false, onClick }: {
  icon: IconName; label: string; active?: boolean; dot?: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-colors ${
        active ? 'bg-raised text-accent' : 'text-fg-muted hover:text-fg'
      }`}
    >
      <Icon name={icon} className="size-[22px]" strokeWidth={active ? 2.2 : 1.9} />
      {label}
      {dot && <span aria-label="New entries" className="absolute top-2.5 right-[calc(50%-14px)] size-2 rounded-full bg-danger" />}
    </button>
  );
}
