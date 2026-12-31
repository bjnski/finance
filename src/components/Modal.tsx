import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { color, tint } from '@/theme';
import { IconButton } from './ui/Button';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
  /** center: a dialog in the middle; side: a panel down the right. Both are bottom sheets on phones. */
  placement?: 'center' | 'side';
  /** Shown before the title, e.g. a category icon. */
  leading?: ReactNode;
  /** Buttons beside the close button. */
  actions?: ReactNode;
  /** Keep the title for screen readers only, when the content says it already. */
  hideTitle?: boolean;
  /** A CSS colour washed over the top of the sheet; the app's accent when not given. */
  accent?: string;
}

/** How strongly the top of a sheet is tinted, in percent: a category's colour, or the app's own. */
const WASH = { own: 30, app: 16 };
/** How far down the tint fades out. */
const WASH_DEPTH = '26rem';

const PANEL = {
  center: {
    frame: 'items-end sm:items-start justify-center sm:p-4 sm:pt-16',
    panel: 'max-h-[92vh] sm:max-h-[82vh] rounded-t-card sm:rounded-card',
  },
  side: {
    frame: 'items-end justify-center sm:items-stretch sm:justify-end sm:p-3',
    panel: 'max-h-[92vh] sm:max-h-none sm:h-full rounded-t-card sm:rounded-card',
  },
};

// Open sheets, newest last: Escape closes only the top one.
const stack: symbol[] = [];

/** The width of a details panel sliding in from the side (an entry, a category, a budget). */
export const SIDE_PANEL_WIDTH = 'sm:max-w-[30rem]';

// A sheet from the bottom on phones; a centred dialog or a side panel on wider
// screens, on top of the whole page. Escape and a tap on the dimmed page close it.
export function Modal({
  title, onClose, children, maxWidth = 'max-w-2xl', placement = 'center', leading, actions, hideTitle = false, accent,
}: ModalProps) {
  const titleId = useId();
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const me = Symbol(title);
    stack.push(me);
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack[stack.length - 1] === me) closeRef.current();
    };
    document.addEventListener('keydown', handler);
    // The page behind stays put while the sheet scrolls.
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      stack.splice(stack.indexOf(me), 1);
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = overflow;
    };
  }, [title]);

  const layout = PANEL[placement];
  const dialog = (
    <div className={`fixed inset-0 z-50 flex ${layout.frame}`}>
      <div className="absolute inset-0 bg-overlay/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative flex w-full ${maxWidth} ${layout.panel} flex-col overflow-hidden border border-line bg-surface shadow-sheet sm:shadow-pop safe-bottom`}
        style={{ backgroundImage: `linear-gradient(to bottom, ${accent ? tint(accent, WASH.own) : tint(color('accent'), WASH.app)}, transparent ${WASH_DEPTH})` }}
      >
        <div aria-hidden className="sm:hidden mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong" />
        <div className="flex items-center gap-3 px-5 sm:px-6 pt-3 sm:pt-5 pb-3">
          {leading}
          <h2 id={titleId} className={hideTitle ? 'sr-only' : 'min-w-0 flex-1 truncate text-heading font-semibold leading-tight text-fg'}>{title}</h2>
          {hideTitle && <span className="flex-1" />}
          {actions}
          <IconButton icon="close" label="Close" tone="raised" onClick={onClose} className="size-9" />
        </div>
        <div className="flex-1 overflow-y-auto scrollbar-thin">{children}</div>
      </div>
    </div>
  );
  // Rendered on the page itself, not inside whatever opened it: a card that
  // lifts on hover (a transform) would otherwise box a fixed panel into the card.
  return typeof document === 'undefined' ? dialog : createPortal(dialog, document.body);
}
