/* Turns a PDF (such as a CTH inquiry saved or printed from ILS-S) into plain text lines, in the browser.
   pdf.js is loaded only when a PDF is opened, so it adds nothing to the app's first load. */

import { itemsToLines } from './pdfLines';

export async function pdfToText(file) {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const lines = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      lines.push(...itemsToLines((await page.getTextContent()).items));
    }
  } finally {
    doc.destroy();
  }
  return lines.join('\n');
}
