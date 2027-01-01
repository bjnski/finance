import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Open sheets and dialogs, newest last: Escape closes only the top one, and
// not when a field has used the key already (to put back what was typed).
const stack: symbol[] = [];

/** Closes on Escape while this is the top sheet or dialog. */
export function useEscapeLayer(name: string, onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const me = Symbol(name);
    stack.push(me);
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && stack[stack.length - 1] === me) closeRef.current();
    };
    document.addEventListener('keydown', handler);
    return () => {
      stack.splice(stack.indexOf(me), 1);
      document.removeEventListener('keydown', handler);
    };
  }, [name]);
}

/** Puts a layer on the page itself, not inside whatever opened it: a card that lifts on hover (a transform) would box a fixed layer into the card. */
export const onPage = (layer: ReactNode) => (typeof document === 'undefined' ? layer : createPortal(layer, document.body));
