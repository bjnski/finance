import { Fragment, type ReactNode } from 'react';

/**
 * A translated sentence with some of its parts drawn as elements: each
 * "{name}" left in `text` becomes `parts.name`. Lets a whole sentence be one
 * text to translate while an amount in it is still styled: pass the
 * translated text with its {amount} left in, and parts.amount as the element.
 */
export function richText(text: string, parts: Record<string, ReactNode>): ReactNode {
  return text.split(/(\{\w+\})/).map((piece, i) => {
    const name = /^\{(\w+)\}$/.exec(piece)?.[1];
    return <Fragment key={i}>{name !== undefined && name in parts ? parts[name] : piece}</Fragment>;
  });
}
