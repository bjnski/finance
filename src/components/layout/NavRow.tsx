import { Icon, type IconName } from '@/components/ui/Icon';
import { CountBadge } from '@/components/ui/Badge';

// One row of the sidebar or the "More" sheet.
export function NavRow({ icon, label, active = false, badge = 0, onClick, size = 'md' }: {
  icon: IconName;
  label: string;
  active?: boolean;
  badge?: number;
  onClick: () => void;
  size?: 'md' | 'lg';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex w-full items-center gap-3 rounded-control px-3 text-left transition-colors ${
        size === 'lg' ? 'h-12 text-[15px]' : 'h-10 text-sm'
      } ${active ? 'bg-raised font-semibold text-fg' : 'font-medium text-fg-muted hover:bg-raised hover:text-fg'}`}
    >
      <Icon name={icon} className={`size-[18px] ${active ? 'text-accent' : ''}`} />
      <span className="flex-1 truncate">{label}</span>
      <CountBadge count={badge} />
    </button>
  );
}
