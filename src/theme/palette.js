// The ledger palette: one source for Tailwind (tailwind.config.js) and for
// code that needs raw colour values (charts). Plain JS so both can import it.

export const colors = {
  paper: '#F7F6F2', // warm off-white document background
  ledgerbar: '#F1F0EA', // subtle alternating row / muted fill
  ink: '#23261D', // near-black bookkeeping ink
  inkSoft: '#6A6F60', // muted labels
  rule: '#E0DFD6', // printed hairline
  ruleBold: '#B4B2A6', // section rule
  debit: '#9C2A24', // over budget / negative: "in the red"
  credit: '#3B5540', // positive balance / success
  caution: '#A66A00', // nearing a limit / short of goal: earthy ochre
};

// Category colours: muted inks that sit on paper, ordered so neighbours differ
// in hue. Each keeps at least 3:1 contrast against white (see theme.test.ts).
export const categoryPalette = [
  '#9A6B1F', // ochre
  '#46607E', // slate blue
  '#A4472B', // rust
  '#4F6B3A', // moss
  '#7A4769', // plum
  '#3F7470', // teal grey
  '#B0662F', // sienna
  '#4A4F8A', // indigo ink
  '#7A7430', // olive
  '#8E3B3B', // brick
  '#6D8566', // sage
  '#8C6A8A', // mauve
];
