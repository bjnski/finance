import { useState, type KeyboardEvent } from 'react';
import {
  DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, type Modifier,
  type Announcements, type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Modal, SIDE_PANEL_WIDTH } from '@/components/Modal';
import { Button, IconButton } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Switch } from '@/components/ui/Switch';
import { reorderShown } from '@/utils/cardOrder';
import { t } from '@/i18n/t';
import { useLayouts } from './layoutContext';

// A card being dragged moves only up and down, and stays inside the list.
const alongTheList: Modifier = ({ transform, draggingNodeRect, containerNodeRect }) => {
  let y = transform.y;
  if (draggingNodeRect && containerNodeRect) {
    y = Math.min(Math.max(y, containerNodeRect.top - draggingNodeRect.top), containerNodeRect.bottom - draggingNodeRect.bottom);
  }
  return { ...transform, x: 0, y };
};

interface Card { id: string; label: string }

// The screen's cards as a list: drag one by its handle (or use the arrows,
// or the keyboard) to move it, and switch one off to put it away. The screen
// follows as you go, and it's saved to your account.
export function ArrangeSheet({ screen, order, hidden, cards, twoColumns = false, onClose }: {
  /** The screen shows its cards in two columns on wide screens, taking turns. */
  twoColumns?: boolean;
  screen: string;
  /** Every card of the screen, in its current order. */
  order: string[];
  hidden: string[];
  /** The cards that have something to show right now, in order. */
  cards: Card[];
  onClose: () => void;
}) {
  const { save } = useLayouts();
  const [dragging, setDragging] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = cards.map((c) => c.id);
  const labelOf = (id: unknown) => cards.find((c) => c.id === id)?.label ?? '';
  const position = (id: unknown) => ids.indexOf(String(id)) + 1;

  const saveOrder = (shownOrder: string[]) => save(screen, { order: reorderShown(order, shownOrder), hidden });
  const move = (from: number, to: number) => { if (to >= 0 && to < ids.length) saveOrder(arrayMove(ids, from, to)); };
  const toggle = (id: string, on: boolean) => save(screen, { order, hidden: on ? hidden.filter((h) => h !== id) : [...hidden, id] });
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(false);
    if (over && active.id !== over.id) move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => t('Picked up {card}.', { card: labelOf(active.id) }),
    onDragOver: ({ active, over }) => (over ? t('{card} is at place {n} of {total}.', { card: labelOf(active.id), n: position(over.id), total: ids.length }) : ''),
    onDragEnd: ({ active, over }) => (over ? t('{card} put at place {n} of {total}.', { card: labelOf(active.id), n: position(over.id), total: ids.length }) : ''),
    onDragCancel: ({ active }) => t('{card} left where it was.', { card: labelOf(active.id) }),
  };

  // Escape during a keyboard drag cancels the drag, not the sheet.
  const keepEscape = (e: KeyboardEvent) => { if (dragging && e.key === 'Escape') e.preventDefault(); };

  return (
    <Modal title={t('Arrange cards')} onClose={onClose} maxWidth={SIDE_PANEL_WIDTH} placement="side">
      <div className="px-5 pb-6 sm:px-6">
      <p className="mb-4 text-sm text-fg-muted">{t('Drag the cards into the order you like, and switch off the ones you don’t need. It’s saved to your account, on every device.')}</p>
      {twoColumns && <p className="-mt-2 mb-4 text-sm text-fg-muted">{t('On a wide screen the cards take turns in two columns: the first on the left, the second on the right, and so on.')}</p>}
      <div onKeyDown={keepEscape}>
        <DndContext
          sensors={sensors} collisionDetection={closestCenter} modifiers={[alongTheList]}
          onDragStart={() => setDragging(true)} onDragEnd={onDragEnd} onDragCancel={() => setDragging(false)}
          accessibility={{
            announcements,
            screenReaderInstructions: { draggable: t('To move a card, press Space, move it with the arrow keys, then press Space again to put it down, or Escape to leave it.') },
          }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {cards.map((c, i) => (
                <Row
                  key={c.id} card={c} on={!hidden.includes(c.id)} first={i === 0} last={i === cards.length - 1}
                  onToggle={(on) => toggle(c.id, on)} onUp={() => move(i, i - 1)} onDown={() => move(i, i + 1)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </div>
      <div className="mt-5 flex items-center justify-between gap-2">
        <Button variant="ghost" icon="repeat" onClick={() => save(screen, null)}>{t('Back to the original order')}</Button>
        <Button onClick={onClose}>{t('Done')}</Button>
      </div>
      </div>
    </Modal>
  );
}

function Row({ card, on, first, last, onToggle, onUp, onDown }: {
  card: Card; on: boolean; first: boolean; last: boolean;
  onToggle: (on: boolean) => void; onUp: () => void; onDown: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: card.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-card py-2 pl-1 pr-3 ${isDragging ? 'relative z-10 bg-surface shadow-pop ring-1 ring-accent' : 'bg-raised/60'}`}
    >
      <button
        ref={setActivatorNodeRef} type="button" {...attributes} {...listeners}
        aria-label={t('Move {card}', { card: card.label })}
        className="inline-flex size-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-control text-fg-muted hover:bg-hover hover:text-fg active:cursor-grabbing"
      >
        <Icon name="grip" className="size-5" strokeWidth={3} />
      </button>
      <span className={`min-w-0 flex-1 ${on ? '' : 'opacity-60'}`}><Switch checked={on} onChange={onToggle} label={card.label} /></span>
      <IconButton icon="arrowUp" label={t('Move {card} up', { card: card.label })} onClick={onUp} disabled={first} className="size-8 disabled:opacity-30" />
      <IconButton icon="arrowDown" label={t('Move {card} down', { card: card.label })} onClick={onDown} disabled={last} className="size-8 disabled:opacity-30" />
    </li>
  );
}
