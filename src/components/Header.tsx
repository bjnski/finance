import { useEffect, useRef, useState } from 'react';
import { formatMonthLabel, prevMonth, nextMonth, currentMonth } from '@/utils/format';

type MenuModal =
  | 'history' | 'transactions' | 'bankImport' | 'household'
  | 'categories' | 'merchantGraph' | 'dataCheck' | 'dataPortability';
// Screens opened from the menu, plus 'matchPast': Shops & rules opened
// straight on "Match past entries" (from the data check).
export type ModalName = MenuModal | 'matchPast';

interface HeaderProps {
  month: string;
  onMonthChange: (month: string) => void;
  unseenCount: number;
  onOpen: (modal: ModalName) => void;
  onSignOut: () => void;
}

// Icon paths (24×24, stroked) for the menu.
const ICONS: Record<MenuModal | 'signOut', string[]> = {
  history: ['M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z'],
  transactions: ['M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'],
  bankImport: ['M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z'],
  household: ['M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6 0a3 3 0 10-2.5-4.66'],
  categories: [
    'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z',
    'M15 12a3 3 0 11-6 0 3 3 0 016 0z',
  ],
  merchantGraph: ['M3 9l1.5-5h15L21 9M3 9h18M3 9v11h18V9M9 20v-6h6v6'],
  dataCheck: ['M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z'],
  dataPortability: ['M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12'],
  signOut: ['M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1'],
};

const MENU: { modal: MenuModal; label: string }[] = [
  { modal: 'history', label: 'Recently added' },
  { modal: 'transactions', label: 'Transactions' },
  { modal: 'bankImport', label: 'Import bank statement' },
  { modal: 'household', label: 'Household' },
  { modal: 'categories', label: 'Categories' },
  { modal: 'merchantGraph', label: 'Shops & rules' },
  { modal: 'dataCheck', label: 'Data check' },
  { modal: 'dataPortability', label: 'Backup & restore' },
];

export function Header({ month, onMonthChange, unseenCount, onOpen, onSignOut }: HeaderProps) {
  const isCurrentMonth = month === currentMonth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  function runAndClose(fn: () => void) {
    setMenuOpen(false);
    fn();
  }

  return (
    <header className="sticky top-0 z-40 safe-top bg-paper/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 h-14 grid grid-cols-[2.5rem_1fr_2.5rem] items-center">
        <div className="w-8 h-8 rounded-[9px] bg-note flex items-center justify-center fig text-[17px] leading-none text-brass" aria-hidden>
          д
        </div>

        <div className="flex items-center justify-center gap-1">
          <button
            onClick={() => onMonthChange(prevMonth(month))}
            className="w-9 h-9 flex items-center justify-center rounded-full text-note hover:bg-ledgerbar transition-colors"
            aria-label="Previous month"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <button
            onClick={() => onMonthChange(currentMonth())}
            title={isCurrentMonth ? undefined : 'Back to this month'}
            className="fig min-w-[10.5rem] px-2 h-9 text-[20px] font-medium text-ink rounded-lg hover:bg-ledgerbar transition-colors"
          >
            {formatMonthLabel(month)}
          </button>
          <button
            onClick={() => onMonthChange(nextMonth(month))}
            className="w-9 h-9 flex items-center justify-center rounded-full text-note hover:bg-ledgerbar transition-colors"
            aria-label="Next month"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>

        <div className="relative justify-self-end" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className={`relative w-10 h-10 flex items-center justify-center rounded-full text-note transition-colors ${menuOpen ? 'bg-ledgerbar' : 'hover:bg-ledgerbar'}`}
            aria-label={unseenCount > 0 ? `Menu, ${unseenCount} new from your household` : 'Menu'}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeWidth={2} d="M4 7h16M4 12h16M4 17h16" /></svg>
            {unseenCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 flex items-center justify-center rounded-full bg-debit text-white text-[10px] font-semibold leading-none ring-2 ring-paper">
                {unseenCount > 9 ? '9+' : unseenCount}
              </span>
            )}
          </button>

          {menuOpen && (
            <div role="menu" className="absolute right-0 mt-2 w-60 bg-panel rounded-2xl shadow-[0_12px_32px_rgba(18,62,51,0.18)] border border-rule-bold py-2 z-50">
              {MENU.map(({ modal, label }) => (
                <MenuItem
                  key={modal}
                  label={label}
                  icon={ICONS[modal]}
                  badge={modal === 'history' ? unseenCount : 0}
                  onClick={() => runAndClose(() => onOpen(modal))}
                />
              ))}
              <div className="my-1.5 mx-4 border-t border-rule" />
              <MenuItem label="Sign out" icon={ICONS.signOut} onClick={() => runAndClose(onSignOut)} />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function MenuItem({ label, onClick, icon, badge = 0 }: {
  label: string;
  onClick: () => void;
  icon: string[];
  badge?: number;
}) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-2.5 text-[15px] text-ink hover:bg-ledgerbar active:bg-rule transition-colors"
    >
      <svg className="w-[18px] h-[18px] text-note shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
        {icon.map((d) => <path key={d} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />)}
      </svg>
      {label}
      {badge > 0 && (
        <span className="ml-auto min-w-[20px] h-5 px-1.5 flex items-center justify-center rounded-full bg-debit text-white text-[11px] font-semibold leading-none">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </button>
  );
}
