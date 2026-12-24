// Some statements (Sparkasse's, for one) embed their Cyrillic text in fonts
// that lack a ToUnicode table. pdf.js then hands back the font's glyph
// numbers instead of letters ("ƫƸƣƪƷ" for "БОЈАН"). The embedded TrueType
// font files still carry their own character map, so we read those straight
// from the PDF and translate glyph numbers back into letters.

const latin1 = new TextDecoder('latin1');

async function inflate(data: Uint8Array): Promise<Uint8Array | null> {
  if (data.length < 2 || (data[0] & 0x0f) !== 8) return null;
  // Some PDF writers declare a small window in the zlib header (e.g. 8 KB)
  // yet reference further back; desktop zlib tolerates that, browsers' streams
  // don't. Declare the full 32 KB window, keeping the header checksum valid.
  const fixed = new Uint8Array(data);
  fixed[0] = 0x78;
  const flags = fixed[1] & 0xe0;
  fixed[1] = flags + (31 - ((0x78 * 256 + flags) % 31)) % 31;
  try {
    const stream = new Blob([fixed as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

// Glyph id → Unicode code point, from a TrueType font's cmap table.
function readCmap(font: Uint8Array, into: Map<number, number>) {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const u16 = (o: number) => view.getUint16(o);
  const u32 = (o: number) => view.getUint32(o);
  const version = u32(0);
  if (version !== 0x00010000 && version !== 0x74727565 /* 'true' */) return;

  let cmap = -1;
  for (let i = 0, n = u16(4); i < n; i++) {
    const rec = 12 + i * 16;
    if (latin1.decode(font.subarray(rec, rec + 4)) === 'cmap') cmap = u32(rec + 8);
  }
  if (cmap < 0) return;

  for (let i = 0, n = u16(cmap + 2); i < n; i++) {
    const platform = u16(cmap + 4 + i * 8);
    const encoding = u16(cmap + 6 + i * 8);
    if (!(platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10)))) continue;
    const sub = cmap + u32(cmap + 8 + i * 8);
    const format = u16(sub);
    if (format === 4) {
      const segX2 = u16(sub + 6);
      const ends = sub + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      for (let s = 0; s < segX2; s += 2) {
        const start = u16(starts + s), end = u16(ends + s), delta = u16(deltas + s), range = u16(ranges + s);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let gid: number;
          if (range === 0) gid = (c + delta) & 0xffff;
          else {
            const at = ranges + s + range + (c - start) * 2;
            if (at + 2 > font.byteLength) continue;
            gid = u16(at);
            if (gid !== 0) gid = (gid + delta) & 0xffff;
          }
          if (gid !== 0 && !into.has(gid)) into.set(gid, c);
        }
      }
    } else if (format === 12) {
      for (let g = 0, groups = u32(sub + 12); g < groups; g++) {
        const at = sub + 16 + g * 12;
        const start = u32(at), end = u32(at + 4), gid = u32(at + 8);
        for (let c = start; c <= end; c++) if (!into.has(gid + c - start)) into.set(gid + c - start, c);
      }
    }
  }
}

// Collects glyph id → letter from every embedded TrueType font (FontFile2
// streams, recognisable by their /Length1 entry) in the PDF.
export async function embeddedGlyphMap(pdf: Uint8Array): Promise<Map<number, number>> {
  const text = latin1.decode(pdf);
  const map = new Map<number, number>();
  const marker = /\/Length1\s+\d+/g;
  let m: RegExpExecArray | null;
  while ((m = marker.exec(text))) {
    const dictStart = text.lastIndexOf('<<', m.index);
    const streamAt = text.indexOf('stream', m.index);
    if (dictStart < 0 || streamAt < 0) continue;
    const dict = text.slice(dictStart, streamAt);
    if (!/FlateDecode/.test(dict)) continue;
    let start = streamAt + 6;
    if (text[start] === '\r') start++;
    if (text[start] === '\n') start++;
    const direct = dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/);
    let end = direct ? start + Number(direct[1]) : text.indexOf('endstream', start);
    if (end < start) continue;
    if (!direct) while (end > start && /\s/.test(text[end - 1])) end--;
    const font = await inflate(pdf.subarray(start, end));
    if (font) {
      try { readCmap(font, map); } catch { /* not a font we can read */ }
    }
  }
  return map;
}

// Translates the glyph numbers pdf.js passed through as characters. pdf.js
// can merge text from several fonts into one string, so this works character
// by character: control characters (the glyph numbers of spaces, dots and
// digits) and Latin Extended-B code points (where the Cyrillic glyph numbers
// land) are translated; neither occurs as real text on a statement. All
// other characters are left alone.
export function decodeGlyphNumbers(str: string, glyphs: Map<number, number>): string {
  if (glyphs.size === 0) return str;
  let out = '';
  for (const ch of str) {
    const cp = ch.codePointAt(0)!;
    const suspect = (cp > 0 && cp < 0x20) || (cp >= 0x180 && cp < 0x300);
    const letter = suspect ? glyphs.get(cp) : undefined;
    out += letter !== undefined && letter !== 0xffff ? String.fromCodePoint(letter) : ch;
  }
  return out;
}
