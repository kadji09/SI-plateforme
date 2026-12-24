const fs = require('fs/promises');

// pdfjs-dist 5.x est publié en ESM : chargé une seule fois, depuis du CommonJS.
let pdfjsPromise = null;
function loadPdfjs() {
  pdfjsPromise ??= import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjsPromise;
}

// Regroupe les morceaux de texte par ligne (même position verticale), de haut en bas.
function itemsToLines(items) {
  const rows = [];
  for (const item of items) {
    if (typeof item.str !== 'string' || item.str.length === 0) continue;
    const y = item.transform[5];
    const x = item.transform[4];
    let row = rows.find((candidate) => Math.abs(candidate.y - y) < 2);
    if (!row) {
      row = { y, pieces: [] };
      rows.push(row);
    }
    row.pieces.push({ x, end: x + (item.width || 0), str: item.str });
  }

  rows.sort((a, b) => b.y - a.y);
  return rows
    .map((row) => {
      row.pieces.sort((a, b) => a.x - b.x);
      let text = '';
      let previousEnd = null;
      for (const piece of row.pieces) {
        if (previousEnd !== null && piece.x - previousEnd > 1.5 && !text.endsWith(' ')) text += ' ';
        text += piece.str;
        previousEnd = piece.end;
      }
      return text.replace(/\s+/g, ' ').trim();
    })
    .filter(Boolean);
}

// Lit les `pagesToRead` dernières pages. Le message d'erreur ne contient jamais le contenu du PDF.
async function readLastPages(absolutePath, pagesToRead) {
  const pdfjs = await loadPdfjs();
  const data = new Uint8Array(await fs.readFile(absolutePath));
  // La libération passe par la tâche de chargement : c'est la seule API présente dans les versions 5.x et 6.x.
  const loadingTask = pdfjs.getDocument({
    data,
    verbosity: 0,
    disableFontFace: true,
    isEvalSupported: false,
    useSystemFonts: false,
  });
  const pdf = await loadingTask.promise;

  try {
    const first = Math.max(1, pdf.numPages - pagesToRead + 1);
    const pages = [];
    for (let number = first; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      pages.push({ pageNumber: number, lines: itemsToLines(content.items) });
      page.cleanup();
    }
    return { totalPages: pdf.numPages, pages };
  } finally {
    await loadingTask.destroy();
  }
}

module.exports = { readLastPages, itemsToLines };
