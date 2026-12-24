const { query } = require('../db/query');

// Requête commune de lecture. Les dates sont converties en texte AAAA-MM-JJ pour éviter les décalages de fuseau.
const DOCUMENT_SELECT = `
  SELECT d.id, d.title, d.description,
         to_char(d.doc_date, 'YYYY-MM-DD') AS doc_date, d.year,
         d.pdf_path, d.pdf_original_name, d.pdf_size,
         d.ppt_path, d.ppt_original_name, d.ppt_size,
         d.image_path, d.image_original_name, d.image_size,
         d.uploaded_by, u.full_name AS uploader_name,
         d.references_status, d.references_extracted_at,
         (SELECT COUNT(*)::int FROM document_references r WHERE r.document_id = d.id) AS references_count,
         d.created_at, d.updated_at
    FROM documents d
    LEFT JOIN users u ON u.id = d.uploaded_by`;

async function findDocumentRow(id) {
  const { rows } = await query(`${DOCUMENT_SELECT} WHERE d.id = $1`, [id]);
  return rows[0] || null;
}

async function listMineRows(userId, { page, limit }) {
  const total = (await query('SELECT COUNT(*)::int AS total FROM documents WHERE uploaded_by = $1', [userId]))
    .rows[0].total;
  const { rows } = await query(
    `${DOCUMENT_SELECT}
      WHERE d.uploaded_by = $1
      ORDER BY d.doc_date DESC, d.id DESC
      LIMIT $2 OFFSET $3`,
    [userId, limit, (page - 1) * limit]
  );
  return { rows, total };
}

// Représentation renvoyée par l'API. Aucun chemin disque n'est exposé.
function toDocumentDto(row) {
  const id = row.id;
  return {
    id,
    title: row.title,
    description: row.description,
    date: row.doc_date,
    year: row.year,
    pdf: { name: row.pdf_original_name, size: Number(row.pdf_size), url: `/api/documents/${id}/pdf` },
    ppt: row.ppt_path
      ? { name: row.ppt_original_name, size: Number(row.ppt_size), url: `/api/documents/${id}/ppt` }
      : null,
    image: row.image_path ? { url: `/api/documents/${id}/image` } : null,
    uploadedBy: row.uploaded_by ? { id: row.uploaded_by, fullName: row.uploader_name } : null,
    references: {
      status: row.references_status,
      count: row.references_count,
      extractedAt: row.references_extracted_at,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

module.exports = { DOCUMENT_SELECT, findDocumentRow, listMineRows, toDocumentDto };
