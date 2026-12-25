// The "Denar" palette: one source for Tailwind (tailwind.config.js) and for
// code that needs raw colour values (charts). Plain JS so both can import it.

export const colors = {
  paper: '#E8EDE4', // sage page
  panel: '#FBFCF9', // light panels on the page
  ledgerbar: '#EEF2EB', // muted fill: bar tracks, hover rows
  ink: '#1A1F1C', // text
  inkSoft: '#56625B', // secondary text
  rule: '#E3E9E0', // hairline between rows
  ruleBold: '#CBD5C8', // panel borders, input underlines
  note: '#123E33', // bottle green: the banknote, primary actions
  noteSoft: '#1D5446', // second green: progress fills
  brass: '#C29A45', // accent, only on the dark green
  debit: '#7A2232', // oxblood: over budget, money out of plan
  credit: '#1D5446', // on track
  caution: '#8A6418', // dark brass for text on light: ahead of pace, short of goal
};

// Category colours: inks that sit on the sage page, ordered so neighbours
// differ in hue. Each keeps at least 3:1 contrast against white (theme.test.ts).
export const categoryPalette = [
  '#1D5446', // bottle green
  '#9A6B1F', // ochre
  '#46607E', // slate blue
  '#7A2232', // oxblood
  '#5F7A3A', // moss
  '#7A4769', // plum
  '#3F7470', // teal grey
  '#A4572B', // rust
  '#4A4F8A', // indigo
  '#7A7430', // olive
  '#8E3B3B', // brick
  '#6B6F64', // graphite
];
