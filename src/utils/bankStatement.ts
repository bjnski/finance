import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { extractLines } from './pdfLines';
import type { StatementLine } from './statementParser';

export { parseStatement, type StatementRow, type StatementLine } from './statementParser';

// Bank statements are read on the device: the PDF is never uploaded anywhere.
export async function readPdfLines(file: File): Promise<StatementLine[]> {
  // Loaded on demand: pdf.js is large and only the import screen needs it.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return extractLines(pdfjs, new Uint8Array(await file.arrayBuffer()));
}
