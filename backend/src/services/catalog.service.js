const fs = require('fs/promises');
const { query } = require('../db/query');
const { AppError } = require('../utils/AppError');
const { buildPagination } = require('../utils/pagination');
const { storedPath } = require('../utils/storage');
const { documentNotFound } = require('./document.access');
const { DOCUMENT_SELECT, findDocumentRow, toDocumentDto } = require('./document.query');

const SORT_SQL = Object.freeze({
  date_desc: 'd.doc_date DESC, d.id DESC',
  date_asc: 'd.doc_date ASC, d.id ASC',
  title_asc: 'd.title ASC, d.id ASC',
});

// Colonnes utilisées pour chaque type de fichier.
const FILE_COLUMNS = Object.freeze({
  pdf: { filename: 'pdf_path', name: 'pdf_original_name' },
  ppt: { filename: 'ppt_path', name: 'ppt_original_name' },
  image: { filename: 'image_path', name: 'image_original_name' },
});

const fileNotFound = () => new AppError(404, 'FILE_NOT_FOUND', 'Fichier introuvable.');

// Recherche : « q » passe par immutable_unaccent, donc « energie » trouve « énergie ».
function buildListWhere({ q, year, hasPpt }) {
  const conditions = [];
  const values = [];
  if (q) {
    values.push(q);
    conditions.push(`d.search_vector @@ websearch_to_tsquery('french', immutable_unaccent($${values.length}))`);
  }
  if (year !== undefined) {
    values.push(year);
    conditions.push(`d.year = $${values.length}`);
  }
  if (hasPpt !== undefined) {
    conditions.push(hasPpt ? 'd.ppt_path IS NOT NULL' : 'd.ppt_path IS NULL');
  }
  return { where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

async function listDocuments(params) {
  const { where, values } = buildListWhere(params);

  const total = (await query(`SELECT COUNT(*)::int AS total FROM documents d ${where}`, values)).rows[0].total;
  const { rows } = await query(
    `${DOCUMENT_SELECT}
      ${where}
      ORDER BY ${SORT_SQL[params.sort]}
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, params.limit, (params.page - 1) * params.limit]
  );

  return {
    data: rows.map(toDocumentDto),
    pagination: buildPagination({ page: params.page, limit: params.limit, total }),
  };
}

async function listYears() {
  const { rows } = await query(
    'SELECT year, COUNT(*)::int AS count FROM documents GROUP BY year ORDER BY year DESC'
  );
  return rows;
}

async function getDocument(id) {
  const row = await findDocumentRow(id);
  if (!row) throw documentNotFound();
  return toDocumentDto(row);
}

// Chemin absolu et nom d'origine d'un fichier. Vérifie que le fichier existe réellement sur le disque.
async function getFile(id, kind) {
  const row = await findDocumentRow(id);
  if (!row) throw documentNotFound();

  const columns = FILE_COLUMNS[kind];
  const filename = row[columns.filename];
  if (!filename) throw fileNotFound();

  const absolutePath = storedPath(kind, filename);
  try {
    await fs.access(absolutePath);
  } catch {
    throw fileNotFound();
  }
  return { path: absolutePath, name: row[columns.name] };
}

async function getStats() {
  const totals = (await query(
    `SELECT COUNT(*)::int AS total,
            COUNT(ppt_path)::int AS with_ppt,
            COUNT(DISTINCT year)::int AS years
       FROM documents`
  )).rows[0];

  const latest = (await query(`${DOCUMENT_SELECT} ORDER BY d.created_at DESC, d.id DESC LIMIT 4`)).rows;

  return {
    totalDocuments: totals.total,
    withPpt: totals.with_ppt,
    yearsCovered: totals.years,
    latest: latest.map(toDocumentDto),
  };
}

module.exports = { listDocuments, listYears, getDocument, getFile, getStats };
