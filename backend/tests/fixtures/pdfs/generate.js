// Génère les PDF de test avec pdfkit. À lancer à la main : node tests/fixtures/pdfs/generate.js
// pdfkit n'est pas chargeable dans jest (dépendance ESM) : les PDF produits sont versionnés et lus par les tests.
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const body = (n) => [`Chapitre ${n} : contenu de test suffisamment long pour le corps du document.`,
  'Un second paragraphe du corps, sans référence bibliographique.'];

const numbered = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => {
  const n = from + i;
  const doi = n === 1 ? ' doi:10.1234/abc.2015' : '';
  return `[${n}] Auteur${n} A., Titre numéro ${n}, Revue scientifique, ${2010 + n}.${doi}`;
});

// Police réduite : 205 entrées doivent tenir dans les dernières pages lues par l'algorithme.
const SPECS_SMALL_FONT = {
  'refs-truncated.pdf': { pages: [body(1), ['Références', ...numbered(1, 205)]], fontSize: 5 },
};

const SPECS = {
  'simple.pdf': [['Rapport annuel de test']],
  // 10 pages : la section Références occupe les deux dernières pages.
  'refs-numbered-10p.pdf': [
    ...Array.from({ length: 8 }, (_, i) => body(i + 1)),
    ['Références', ...numbered(1, 4)],
    numbered(5, 8),
  ],
  // Style auteur-date, entrées sur plusieurs lignes, mot coupé en fin de ligne.
  'refs-apa.pdf': [
    body(1),
    ['Bibliographie',
      'Dupont, J. (2019). Une analyse de la récupé-',
      'ration des sols en zone tropicale.',
      'Martin, B. (2020). Autre travail sur les sols.',
      'Kamga, P. (2018). Gestion de l’eau dans les villes.'],
  ],
  'refs-with-annex.pdf': [
    body(1),
    ['Références', ...numbered(1, 2), 'Annexe A', 'Texte d’annexe qui ne doit pas être une référence, 2017.'],
  ],
  'refs-none.pdf': [body(1), body(2)],
  'refs-no-section.pdf': [body(1), ['[1] Dupont A., Un titre sans section, 2019.', '[2] Martin B., Autre titre, 2020.']],
  // Une page, sans aucun texte : simule un PDF scanné.
  'blank.pdf': [[]],
  'two-pages.pdf': [body(1), body(2)],
  'refs-replace-3.pdf': [body(1), ['Références', ...numbered(1, 3)]],
  'refs-replace-5.pdf': [body(1), ['Références', ...numbered(1, 5)]],
};

function buildPdf(pagesOfLines, fontSize = 11) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 60 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(fontSize);
    pagesOfLines.forEach((lines, index) => {
      if (index > 0) doc.addPage();
      lines.forEach((line) => doc.text(line));
    });
    doc.end();
  });
}

(async () => {
  const outDir = __dirname;
  for (const [name, pages] of Object.entries(SPECS)) {
    fs.writeFileSync(path.join(outDir, name), await buildPdf(pages));
    console.log(`généré : ${name}`);
  }
  for (const [name, spec] of Object.entries(SPECS_SMALL_FONT)) {
    fs.writeFileSync(path.join(outDir, name), await buildPdf(spec.pages, spec.fontSize));
    console.log(`généré : ${name} (police ${spec.fontSize})`);
  }
})();
