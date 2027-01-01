import { useMemo, useState, type ReactNode } from 'react';
import { arrangeCards } from '@/utils/cardOrder';
import { Button } from '@/components/ui/Button';
import { t, tn } from '@/i18n/t';
import { useLayouts } from './layoutContext';
import { ArrangeSheet } from './ArrangeSheet';

export interface BoardCard {
  id: string;
  /** What the card is called in the Arrange sheet. */
  label: string;
  /** The card; nothing when it has nothing to show right now. */
  node: ReactNode;
  /** Across the whole width of a grid. */
  wide?: boolean;
  /** Left out until the member switches it on in the Arrange sheet. */
  offAtFirst?: boolean;
}

const LAYOUT = {
  stack: { box: 'space-y-4', card: '' },
  // Cards side by side are as tall as each other.
  grid: { box: 'grid gap-4 lg:grid-cols-2', card: 'flex flex-col *:flex-1' },
  // Two stacks on wide screens, the cards taking turns: first left, second
  // right, and so on. On phones the stacks dissolve (display: contents) and
  // the cards stand in one column in their order.
  columns: { box: 'flex flex-col gap-4 sm:gap-6 lg:grid lg:grid-cols-2 lg:items-start', card: '' },
};

// A screen's cards in the order the signed-in member arranged them, without
// the ones they put away, and a button to arrange them.
export function CardBoard({ screen, cards, layout = 'stack', className = '', buttonClassName = 'mt-4 flex justify-center' }: {
  screen: string;
  /** Where the Arrange button sits, under the cards. */
  buttonClassName?: string;
  cards: BoardCard[];
  layout?: keyof typeof LAYOUT;
  className?: string;
}) {
  const { layouts } = useLayouts();
  const [arranging, setArranging] = useState(false);
  const saved = layouts[screen];
  const order = useMemo(() => arrangeCards(cards.map((c) => c.id), saved), [cards, saved]);
  const byId = new Map(cards.map((c) => [c.id, c]));
  // Hidden: what the member switched off, and the cards that start off and
  // were never switched on (a saved order names every card it has shown).
  const hiddenIds = [
    ...(saved?.hidden ?? []),
    ...cards.filter((c) => c.offAtFirst && !saved?.order.includes(c.id)).map((c) => c.id),
  ];
  const hidden = new Set(hiddenIds);
  const present = order.map((id) => byId.get(id)!).filter((c) => c.node !== null && c.node !== undefined && c.node !== false);
  const shown = present.filter((c) => !hidden.has(c.id));
  const putAway = present.length - shown.length;
  const look = LAYOUT[layout];

  return (
    <>
      <div className={`${look.box} ${className}`}>
        {layout === 'columns'
          ? [0, 1].map((side) => (
            <div key={side} className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
              {shown.map((c, i) => i % 2 === side && <div key={c.id} style={{ order: i }} className="min-w-0">{c.node}</div>)}
            </div>
          ))
          : shown.map((c) => (
            <div key={c.id} className={`${look.card} ${c.wide && layout === 'grid' ? 'lg:col-span-full' : ''} min-w-0`}>{c.node}</div>
          ))}
      </div>
      <div className={buttonClassName}>
        <Button variant="ghost" size="sm" icon="arrange" onClick={() => setArranging(true)}>
          {putAway ? tn(putAway, 'Arrange cards ({n} hidden)', 'Arrange cards ({n} hidden)') : t('Arrange cards')}
        </Button>
      </div>
      {arranging && (
        <ArrangeSheet
          screen={screen} order={order} hidden={[...hidden]} cards={present} twoColumns={layout === 'columns'}
          onClose={() => setArranging(false)}
        />
      )}
    </>
  );
}
