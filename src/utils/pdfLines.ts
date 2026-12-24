import type * as PdfJs from 'pdfjs-dist';
import { groupLines, type StatementLine } from './statementParser';
import { decodeGlyphNumbers, embeddedGlyphMap } from './pdfGlyphs';

// Reads every text fragment of a PDF with its position, as lines. Takes the
// pdf.js module as an argument so the app can load it lazily.
export async function extractLines(pdfjs: typeof PdfJs, bytes: Uint8Array): Promise<StatementLine[]> {
  const glyphs = await embeddedGlyphMap(bytes);
  const task = pdfjs.getDocument({ data: bytes.slice(), verbosity: 0 }); // pdf.js takes ownership of the buffer
  try {
    const pdf = await task.promise;
    const lines: StatementLine[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      lines.push(...groupLines(p, content.items
        .filter((it): it is Extract<typeof it, { str: string }> => 'str' in it)
        .map((it) => ({
          x: it.transform[4],
          y: it.transform[5],
          width: it.width,
          height: it.height,
          str: decodeGlyphNumbers(it.str, glyphs),
        }))));
      page.cleanup();
    }
    return lines;
  } finally {
    await task.destroy();
  }
}
