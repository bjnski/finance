import { useRef, type KeyboardEvent } from 'react';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { formatMKD } from '@/utils/format';
import type { Autofill } from '@/utils/autofill';
import { t, tn } from '@/i18n/t';

// Past entries matching the memo being typed, under the memo field. Picking
// one fills in the form. Arrow keys move between them; Escape goes back to
// the memo.
export function AutofillList({ fills, categoryName, onPick, onLeave }: {
  fills: Autofill[];
  categoryName: (id: string) => string;
  onPick: (fill: Autofill) => void;
  /** Back to the memo field (Escape, or up from the first one). */
  onLeave: () => void;
}) {
  const list = useRef<HTMLUListElement>(null);

  function move(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const buttons = list.current?.querySelectorAll('button');
    if (!buttons) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); buttons[Math.min(index + 1, buttons.length - 1)].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (index === 0) onLeave(); else buttons[index - 1].focus(); }
    if (e.key === 'Escape') { e.preventDefault(); onLeave(); }
  }

  return (
    <ul ref={list} aria-label={t('Fill in from a past entry')} className="mb-3 overflow-hidden rounded-control border border-line bg-surface">
      {fills.map((fill, i) => {
        const category = categoryName(fill.categoryId);
        return (
          <li key={fill.description} className="border-line not-first:border-t">
            <button
              type="button" onClick={() => onPick(fill)} onKeyDown={(e) => move(e, i)}
              // Keep the memo focused until the click lands, so the list stays open.
              onMouseDown={(e) => e.preventDefault()}
              className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-raised focus-visible:bg-raised focus-visible:outline-hidden"
            >
              <CategoryIcon name={category} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-fg">{fill.description}</span>
                <span className="block truncate text-xs text-fg-muted">
                  {[category, fill.uses > 1 ? tn(fill.uses, '{n} time', '{n} times') : null].filter(Boolean).join(' · ')}
                </span>
              </span>
              {fill.amount !== undefined && <span className="money shrink-0 text-sm text-fg-muted">{formatMKD(fill.amount)}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
