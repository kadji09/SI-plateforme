// Algorithme pur (aucune lecture de fichier) : transforme les lignes des dernières pages en références.

const MIN_TEXT_CHARS = 50;
const MIN_ENTRY_CHARS = 15;
const MAX_ENTRY_CHARS = 2000;
const MAX_ENTRIES = 200;
const MAX_AUTHORS_CHARS = 300;

// Titres de section, sans accents ni casse (voir fold). Une numérotation est acceptée : « 7. Références », « VII - Bibliographie ».
const HEADING_NUMBER = '(?:(?:\\d{1,2}|[ivxl]{1,5})\\s*[.):-]\\s*)?';
// Titres explicites : prioritaires, car un simple « Sources » (légende de tableau, d'annexe) est ambigu.
const TITLE_RE = new RegExp(
  `^${HEADING_NUMBER}(?:liste des )?(references( bibliographiques)?|bibliographie|webographie|bibliography|works cited)` +
    '(?: (?:et|and) (?:webographie|sources|bibliographie|references))?\\s*:?$'
);
const WEAK_TITLE_RE = new RegExp(`^${HEADING_NUMBER}(sources|ouvrages consultes)\\s*:?$`);
const TITLE_CANDIDATES = [
  'reference', 'references', 'references bibliographiques', 'bibliographie',
  'webographie', 'bibliography', 'works cited', 'liste des references',
];
// « Annexe », « Annexe A », « Annexe 1 : Questionnaire », « Appendix 1 »… : un intitulé court après le numéro est accepté.
const STOP_RE = /^((annexes?|appendix|appendices)( [a-z0-9]{1,3})?(\s*[:.–—-]\s*\S.{0,80})?|table des matieres|glossaire|index)\s*:?$/;
const NUMBERED_RE = /^(\[\d{1,3}\]|\d{1,3}[.)])\s+\S/;
const NUMBERED_PREFIX_RE = /^(\[\d{1,3}\]|\d{1,3}[.)])\s+/;
// Style auteur-date : « Nom, I. » ou « NOM I. » en début de ligne (sur le texte d'origine, avec casse).
// Variante française « NOM Prénom (2019) » : l'année entre parenthèses suit directement le nom.
const NAME_YEAR_RE = /^\p{Lu}[\p{L}'’-]+(?: (?:\p{Lu}[\p{L}'’-]+|et|and|&))* \((?:1[89]|20)\d{2}[a-z]?\)/u;
const AUTHOR_DATE_RE = /^(\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+)*, (?:\p{Lu}\.\s?)+|\p{Lu}{2,}[\p{L}'’-]*(?: \p{Lu}[\p{L}'’-]+)*\s(?:\p{Lu}\.\s?)+)/u;

const fold = (text) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

function isSimilarTitle(key) {
  const title = key.replace(new RegExp(`^${HEADING_NUMBER}`), '').replace(/[:.\-–—]+$/g, '').trim();
  if (title.length < 7 || title.length > 36) return false;
  return TITLE_CANDIDATES.some((candidate) =>
    Math.abs(title.length - candidate.length) <= 2 && editDistance(title, candidate) <= 2
  );
}

// Retire les numéros de page seuls et les en-têtes ou pieds de page répétés sur plusieurs pages.
function cleanLines(pages) {
  const pagesByText = new Map();
  for (const page of pages) {
    for (const raw of page.lines) {
      const key = fold(raw);
      if (!pagesByText.has(key)) pagesByText.set(key, new Set());
      pagesByText.get(key).add(page.pageNumber);
    }
  }

  const lines = [];
  for (const page of pages) {
    for (const raw of page.lines) {
      const text = raw.trim();
      if (!text) continue;
      // Numéro de page seul ; une année seule sur sa ligne (fin d'entrée coupée) est conservée.
      if (/^\d{1,4}$/.test(text) && !(Number(text) >= 1900 && Number(text) <= 2100)) continue;
      const repeated = pages.length >= 2 && text.length < 80 && pagesByText.get(fold(text)).size >= 2;
      if (repeated) continue;
      lines.push({ text, page: page.pageNumber });
    }
  }
  return lines;
}

// Dernier titre de section trouvé ; la section s'arrête à la première rubrique hors bibliographie.
function locateSection(lines) {
  let titleIndex = -1;
  let weakIndex = -1;
  lines.forEach((line, index) => {
    const key = fold(line.text);
    if (TITLE_RE.test(key) || isSimilarTitle(key)) titleIndex = index;
    else if (WEAK_TITLE_RE.test(key)) weakIndex = index;
  });
  if (titleIndex === -1) titleIndex = weakIndex;
  if (titleIndex === -1) return { lines, sectionFound: false };

  const body = [];
  for (let i = titleIndex + 1; i < lines.length; i += 1) {
    if (STOP_RE.test(fold(lines[i].text))) break;
    body.push(lines[i]);
  }
  return { lines: body, sectionFound: true };
}

// Découpe la section en entrées. Une ligne qui ne commence pas une entrée est recollée à la précédente.
function splitEntries(lines, sectionFound) {
  const entries = [];
  let current = null;

  for (const line of lines) {
    const numbered = NUMBERED_RE.test(line.text);
    const authorDate = sectionFound && !numbered && (AUTHOR_DATE_RE.test(line.text) || NAME_YEAR_RE.test(line.text));

    if (numbered || authorDate) {
      if (current) entries.push(current);
      current = { parts: [line.text], page: line.page, marker: true };
    } else if (current) {
      current.parts.push(line.text);
    } else if (sectionFound) {
      current = { parts: [line.text], page: line.page, marker: false };
    }
    // Sans titre, les lignes avant le premier marqueur numéroté sont ignorées.
  }
  if (current) entries.push(current);
  return entries;
}

// Recolle les mots coupés en fin de ligne (« informa- » + « tion ») et les lignes d'une même entrée.
function joinParts(parts) {
  return parts
    .reduce((acc, part) => {
      if (acc.endsWith('-') && /^\p{Ll}/u.test(part)) return `${acc.slice(0, -1)}${part}`;
      return `${acc} ${part}`;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function extractYear(text, maxYear) {
  // Suffixe a/b/c accepté (APA : « 2019a ») ; ni dans un identifiant (10.1234/2015, ISO 27001:2013, n°2018/011), ni dans un mot.
  const re = /(?<![\p{L}\p{N}/:°])(1[89]\d{2}|20\d{2})(?:[a-z](?![\p{L}\p{N}]))?(?![\p{L}\p{N}])/gu;
  let match = re.exec(text);
  while (match) {
    const year = Number(match[1]);
    if (year >= 1900 && year <= maxYear) return { year, index: match.index };
    match = re.exec(text);
  }
  return { year: null, index: -1 };
}

function extractDoi(text) {
  const match = /\b10\.\d{4,9}\/[^\s"<>]+/i.exec(text);
  return match ? match[0].replace(/[.,;:)\]]+$/, '') : null;
}

function extractUrl(text) {
  const match = /https?:\/\/[^\s"<>]+/i.exec(text);
  if (!match) return null;
  const candidate = match[0].replace(/[.,;:)\]]+$/, '');
  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? candidate : null;
  } catch {
    return null;
  }
}

// Texte avant l'année, sans traitement plus poussé (demande du cahier).
function extractAuthors(text, yearIndex) {
  if (yearIndex <= 0) return null;
  const candidate = text
    .slice(0, yearIndex)
    .replace(NUMBERED_PREFIX_RE, '')
    .replace(/[\s(,:;]+$/, '')
    .trim();
  if (!candidate || candidate.length > MAX_AUTHORS_CHARS) return null;
  return candidate;
}

function buildItems(entries, sectionFound, maxYear) {
  const items = [];
  for (const entry of entries) {
    const rawText = joinParts(entry.parts).slice(0, MAX_ENTRY_CHARS);
    if (rawText.length < MIN_ENTRY_CHARS) continue;

    const { year, index } = extractYear(rawText, maxYear);
    // Sans titre de section, on ne garde que les entrées numérotées avec une année : moins de bruit.
    if (!sectionFound && (year === null || !entry.marker)) continue;

    const indicators = (year !== null ? 1 : 0) + (entry.marker ? 1 : 0);
    let confidence = 'low';
    if (sectionFound) confidence = indicators === 2 ? 'high' : 'medium';

    items.push({
      rawText,
      authors: extractAuthors(rawText, index),
      year,
      doi: extractDoi(rawText),
      url: extractUrl(rawText),
      confidence,
      page: entry.page,
    });
  }
  return items;
}

// pages : [{ pageNumber, lines: [string] }], les dernières pages lues (ordre de lecture, haut vers bas).
function parseReferences({ pages, now = new Date() }) {
  const textChars = pages.reduce((sum, page) => sum + page.lines.join('').replace(/\s/g, '').length, 0);
  if (textChars < MIN_TEXT_CHARS) {
    return { status: 'no_text', items: [], sectionFound: false };
  }

  const { lines, sectionFound } = locateSection(cleanLines(pages));
  const entries = splitEntries(lines, sectionFound);
  const all = buildItems(entries, sectionFound, now.getFullYear() + 1);
  // Plafond atteint : on le signale (references_truncated) au lieu de tronquer en silence.
  const truncated = all.length > MAX_ENTRIES;
  const items = all.slice(0, MAX_ENTRIES);

  return { status: items.length > 0 ? 'done' : 'none', items, sectionFound, truncated };
}

module.exports = { parseReferences, MIN_TEXT_CHARS, MAX_ENTRIES };
