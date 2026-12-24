const { query } = require('../../db/query');

const REFERENCE_COLUMNS = 'id, position, raw_text, authors, year, doi, url, confidence, source, page';
const COLUMNS_PER_ROW = 10;

// Insertion groupée. Les positions sont données par l'ordre du tableau (1, 2, 3…).
async function insertReferenceRows(client, documentId, items, source) {
  if (items.length === 0) return;

  const params = [];
  const tuples = [];
  items.forEach((item, index) => {
    const start = params.length;
    params.push(
      documentId,
      index + 1,
      item.rawText,
      item.authors ?? null,
      item.year ?? null,
      item.doi ?? null,
      item.url ?? null,
      item.confidence,
      source,
      item.page ?? null
    );
    const placeholders = Array.from({ length: COLUMNS_PER_ROW }, (_, k) => `$${start + k + 1}`);
    tuples.push(`(${placeholders.join(', ')})`);
  });

  await client.query(
    `INSERT INTO document_references
       (document_id, position, raw_text, authors, year, doi, url, confidence, source, page)
     VALUES ${tuples.join(', ')}`,
    params
  );
}

function toReferenceDto(row) {
  return {
    id: row.id,
    position: row.position,
    rawText: row.raw_text,
    authors: row.authors,
    year: row.year,
    doi: row.doi,
    url: row.url,
    confidence: row.confidence,
    source: row.source,
    page: row.page,
  };
}

async function listReferenceDtos(documentId) {
  const { rows } = await query(
    `SELECT ${REFERENCE_COLUMNS} FROM document_references WHERE document_id = $1 ORDER BY position`,
    [documentId]
  );
  return rows.map(toReferenceDto);
}

module.exports = { insertReferenceRows, listReferenceDtos, toReferenceDto, REFERENCE_COLUMNS };
