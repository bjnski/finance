// Shared looks for form controls, so every text box, select and amount field
// matches. Use them as className; add layout (width, margins) alongside.

const base = 'rounded-control bg-raised text-fg border border-transparent transition-colors focus:border-accent focus:outline-hidden disabled:opacity-60';

/** A text, number or date input. */
export const inputClass = `h-10 w-full px-3 text-sm ${base}`;

/** A compact input, for inline edits in tables and lists. */
export const inputSmClass = `h-8 w-full px-2.5 text-[13px] ${base}`;

/** A native select. */
export const selectClass = `h-10 px-3 pr-8 text-sm ${base}`;

/** A compact native select. */
export const selectSmClass = `h-8 px-2 text-[13px] ${base}`;

/** A multi-line text box. */
export const textareaClass = `min-h-24 w-full resize-y px-3 py-2.5 text-sm ${base}`;

/** A borderless note box inside an entry form's card; the card around it gives the background. */
export const noteAreaClass = 'w-full resize-none rounded-control bg-transparent px-3 py-2.5 text-[15px] text-fg placeholder:text-fg-muted focus:outline-hidden';

/** A description written as a row of an entry form's card, lined up with the rows' labels. */
export const memoRowClass = 'block w-full resize-none bg-transparent py-3 text-[15px] text-fg placeholder:text-fg-muted focus:outline-hidden';

/** The large amount field at the top of an entry form. */
export const amountInputClass = 'fig w-full bg-transparent text-[44px] font-semibold leading-none text-fg focus:outline-hidden';

/** A label above a field. */
export const labelClass = 'mb-1 block text-xs font-medium text-fg-muted';

/** A small inline form's box: raised, padded, its fields spaced. */
export const formBoxClass = 'space-y-3 rounded-control bg-raised/60 p-3';
