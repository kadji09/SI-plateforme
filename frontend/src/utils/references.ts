type PdfItem = { str?: string; transform?: number[]; width?: number };
type PdfPage = { pageNumber: number; lines: string[] };
type PdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (options: { data: Uint8Array; verbosity: number; isEvalSupported: boolean }) => {
    destroy: () => Promise<void>;
    promise: Promise<{
      numPages: number;
      getPage: (n: number) => Promise<{
        getTextContent: () => Promise<{ items: PdfItem[] }>;
        cleanup: () => void;
      }>;
    }>;
  };
};

const fold = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const headings = ['references', 'reference', 'references bibliographiques', 'bibliographie', 'bibliography', 'webographie', 'works cited'];
const distance = (a: string, b: string) => {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
};

function linesFromItems(items: PdfItem[]) {
  const rows: { y: number; parts: { x: number; end: number; text: string }[] }[] = [];
  for (const item of items) {
    if (!item.str?.trim() || !item.transform) continue;
    const x = item.transform[4] ?? 0;
    const y = item.transform[5] ?? 0;
    let row = rows.find((candidate) => Math.abs(candidate.y - y) < 2);
    if (!row) { row = { y, parts: [] }; rows.push(row); }
    row.parts.push({ x, end: x + (item.width ?? 0), text: item.str });
  }
  return rows.sort((a, b) => b.y - a.y).map((row) => {
    row.parts.sort((a, b) => a.x - b.x);
    let text = '';
    let previousEnd = -Infinity;
    for (const part of row.parts) {
      if (text && part.x - previousEnd > 1.5 && !text.endsWith(' ')) text += ' ';
      text += part.text;
      previousEnd = part.end;
    }
    return text.replace(/\s+/g, ' ').trim();
  }).filter(Boolean);
}

function isHeading(line: string) {
  const normalized = fold(line).replace(/^(?:(?:\d{1,2}|[ivxl]{1,5})\s*[.):\-]\s*)/, '').replace(/[:.\-–—]+$/g, '').trim();
  return headings.some((heading) => normalized === heading || (normalized.length >= 7 && Math.abs(normalized.length - heading.length) <= 2 && distance(normalized, heading) <= 2));
}

function extractEntries(pages: PdfPage[]) {
  const lines = pages.flatMap((page) => page.lines.map((text) => ({ text, page: page.pageNumber })));
  let heading = -1;
  lines.forEach((line, index) => { if (isHeading(line.text)) heading = index; });
  const body = heading >= 0 ? lines.slice(heading + 1) : lines;
  const entries: string[] = [];
  let current = '';
  for (const { text } of body) {
    const key = fold(text);
    if (/^(annexe|annexes|appendix|appendices|glossaire|index|table des matieres)\b/.test(key)) break;
    const standaloneNumber = /^(?:\[\d{1,3}\]|\d{1,3}[.)])$/.test(text.trim());
    const numbered = /^(?:\[\d{1,3}\]|\d{1,3}[.)])\s*\S/.test(text);
    const authorYear = /^(?:[A-ZÀ-Þ][\p{L}'’.-]+(?:\s+[\p{L}'’.-]+){0,3}[, ]+).{0,60}\b(?:18|19|20)\d{2}\b/u.test(text);
    if (standaloneNumber) {
      // PDF.js peut placer le numéro de référence sur une ligne visuelle distincte.
      // Si le texte de l’entrée a été rencontré juste avant, rattacher le marqueur à ce début.
      if (current && !/^(?:\[\d{1,3}\]|\d{1,3}[.)])\s*/.test(current)) current = `${text} ${current}`;
      else {
        if (current) entries.push(current);
        current = text;
      }
    } else if (numbered || (heading >= 0 && authorYear)) {
      if (current) entries.push(current);
      current = text;
    } else if (current) current += ` ${text}`;
    else if (heading >= 0 && text.length > 35) current = text;
  }
  if (current) entries.push(current);
  const selected = entries.map((entry) => entry.replace(/\s+/g, ' ').trim())
    .filter((entry) => entry.length >= 20 && /\b(?:18|19|20)\d{2}\b|10\.\d{4,9}\/|https?:\/\//i.test(entry));
  return selected.join('\n');
}

/** Extrait les références du PDF choisi, sur les six dernières pages (N à N-5). */
export async function extractReferences(file: File): Promise<string> {
  const pdfjs = await import('../vendor/pdf.min.mjs') as unknown as PdfJs;
  pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data, verbosity: 0, isEvalSupported: false });
  const pdf = await loadingTask.promise;
  try {
    const firstPage = Math.max(1, pdf.numPages - 5);
    const pages: PdfPage[] = [];
    for (let pageNumber = firstPage; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push({ pageNumber, lines: linesFromItems(content.items) });
      page.cleanup();
    }
    return extractEntries(pages);
  } finally {
    await loadingTask.destroy();
  }
}
