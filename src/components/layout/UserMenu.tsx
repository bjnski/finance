import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { SETTINGS, type View } from '@/navigation';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { useAppearance } from '@/theme/useAppearance';
import { withDark } from '@/theme/appearance';
import { AmountsToggle } from './AmountsToggle';
import { useDisplayName, type SignedInUser } from './signedInUser';
import { t } from '@/i18n/t';

// The signed-in person at the foot of the sidebar. Their name opens a menu of
// the settings (household, appearance, backup), a dark-mode switch and
// signing out; the eye beside it blurs every amount.
export function UserMenu({ user, view, onNavigate, onSignOut, amountsHidden, onToggleAmounts }: {
  user: SignedInUser;
  view: View;
  onNavigate: (view: View) => void;
  onSignOut: () => void;
  amountsHidden: boolean;
  onToggleAmounts: () => void;
}) {
  const name = useDisplayName(user);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties>({});

  // The menu sits on the page, above the name: the sidebar scrolls, and would
  // clip anything wider than itself.
  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      const r = trigger.current?.getBoundingClientRect();
      if (r) setPlace({ left: r.left, bottom: window.innerHeight - r.top + 8 });
    };
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [open]);

  // Closes on a click outside or Escape; opening puts focus on the first item.
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!wrap.current?.contains(target) && !menu.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function moveFocus(e: ReactKeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  }

  const go = (next: View) => { setOpen(false); onNavigate(next); };

  return (
    <div ref={wrap} className="relative">
      {open && createPortal(
        <div
          ref={menu} role="menu" aria-label={t('Profile and settings')} onKeyDown={moveFocus} style={place}
          className="fixed z-50 w-64 rounded-card border border-line-strong bg-surface p-1.5 shadow-pop"
        >
          {SETTINGS.map((s) => (
            <MenuItem key={s.view} icon={s.icon} label={t(s.label)} active={view === s.view} onClick={() => go(s.view)} />
          ))}
          <DarkModeSwitch menuItem />
          <div className="my-1 border-t border-line" />
          <MenuItem icon="signOut" label={t('Sign out')} danger onClick={() => { setOpen(false); onSignOut(); }} />
        </div>,
        document.body,
      )}

      <div className="flex items-center gap-1">
        <button
          ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}
          className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-raised ${open ? 'bg-raised' : ''}`}
        >
          <Avatar name={name} photoURL={user.photoURL} size="sm" />
          <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-tight font-medium break-words text-fg">{name}</span>
        </button>
        <AmountsToggle hidden={amountsHidden} onToggle={onToggleAmounts} className="size-8" />
      </div>
    </div>
  );
}

function MenuItem({ icon, label, active = false, danger = false, onClick }: {
  icon: Parameters<typeof Icon>[0]['name'];
  label: string;
  active?: boolean;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button" role="menuitem" onClick={onClick} aria-current={active ? 'page' : undefined}
      className={`flex h-9 w-full items-center gap-3 rounded-control px-2.5 text-left text-sm font-medium transition-colors focus-visible:bg-raised focus-visible:outline-hidden ${
        danger ? 'text-danger hover:bg-danger/10' : active ? 'bg-raised text-fg' : 'text-fg-muted hover:bg-raised hover:text-fg'}`}
    >
      <Icon name={icon} className={`size-4.5 ${active ? 'text-accent' : ''}`} />
      <span className="flex-1 truncate">{label}</span>
    </button>
  );
}

/** Light or dark at a flick: sun, switch, moon. In a menu it's a menu item; elsewhere a plain switch row. */
export function DarkModeSwitch({ menuItem = false, size = 'md' }: { menuItem?: boolean; size?: 'md' | 'lg' }) {
  const { appearance, dark, setAppearance } = useAppearance();
  return (
    <button
      type="button" role={menuItem ? 'menuitemcheckbox' : 'switch'} aria-checked={dark}
      onClick={() => setAppearance(withDark(appearance, !dark))}
      className={`flex w-full items-center gap-3 rounded-control px-2.5 text-left font-medium text-fg-muted transition-colors hover:bg-raised hover:text-fg focus-visible:bg-raised focus-visible:outline-hidden ${
        size === 'lg' ? 'h-12 px-3 text-body' : 'h-9 text-sm'}`}
    >
      <span aria-hidden className="size-4.5 shrink-0" />
      <span className="flex-1">{t('Dark mode')}</span>
      <Icon name="sun" className={`size-4 ${dark ? 'text-fg-muted' : 'text-highlight'}`} />
      <span aria-hidden className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${dark ? 'bg-accent' : 'bg-line-strong'}`}>
        <span className={`absolute top-0.5 left-0 size-4 rounded-full bg-on-accent shadow-pop transition-transform ${dark ? 'translate-x-[1.125rem]' : 'translate-x-0.5'}`} />
      </span>
      <Icon name="moon" className={`size-4 ${dark ? 'text-fg' : 'text-fg-muted'}`} />
    </button>
  );
}
