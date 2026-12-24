const { AppError } = require('../../utils/AppError');
const { parseWith } = require('../../validators/parse');
const { replaceReferencesSchema } = require('../../validators/reference.validator');
const { query } = require('../../db/query');
const { withLockedDocument, documentNotFound } = require('../document.access');
const { scheduleExtraction } = require('./referenceExtraction.service');
const { insertReferenceRows, listReferenceDtos } = require('./reference.repository');

const extractionInProgress = () =>
  new AppError(409, 'EXTRACTION_IN_PROGRESS', 'L’extraction des références est en cours. Réessayez dans quelques instants.');

// Remplace toute la liste par celle envoyée après relecture. Les éléments passent en source « manual ».
async function replaceManualReferences(documentId, body, user) {
  const input = parseWith(replaceReferencesSchema, body);

  const status = await withLockedDocument(documentId, user, async (client, row) => {
    if (row.references_status === 'pending') throw extractionInProgress();

    await client.query('DELETE FROM document_references WHERE document_id = $1', [documentId]);
    const items = input.items.map((item) => ({
      rawText: item.rawText,
      authors: item.authors,
      year: item.year,
      doi: item.doi,
      url: item.url,
      confidence: 'high',
      page: null,
    }));
    await insertReferenceRows(client, documentId, items, 'manual');

    const newStatus = items.length > 0 ? 'done' : 'none';
    await client.query(
      'UPDATE documents SET references_status = $2, references_extracted_at = now(), references_truncated = false WHERE id = $1',
      [documentId, newStatus]
    );
    return newStatus;
  });

  return { status, items: await listReferenceDtos(documentId) };
}

// Relance l'extraction : efface toutes les références (y compris les modifications manuelles).
async function requestExtraction(documentId, user) {
  const row = await withLockedDocument(documentId, user, async (client, current) => {
    await client.query('DELETE FROM document_references WHERE document_id = $1', [documentId]);
    await client.query(
      "UPDATE documents SET references_status = 'pending', references_extracted_at = NULL, references_truncated = false WHERE id = $1",
      [documentId]
    );
    return current;
  });

  scheduleExtraction(documentId, row.pdf_path);
  return { status: 'pending' };
}

async function deleteReference(documentId, referenceId, user) {
  await withLockedDocument(documentId, user, async (client, row) => {
    if (row.references_status === 'pending') throw extractionInProgress();

    const { rowCount } = await client.query(
      'DELETE FROM document_references WHERE id = $1 AND document_id = $2',
      [referenceId, documentId]
    );
    if (rowCount === 0) {
      throw new AppError(404, 'REFERENCE_NOT_FOUND', 'Référence introuvable.');
    }

    const remaining = (await client.query(
      'SELECT COUNT(*)::int AS n FROM document_references WHERE document_id = $1',
      [documentId]
    )).rows[0].n;
    if (remaining === 0 && row.references_status === 'done') {
      await client.query("UPDATE documents SET references_status = 'none' WHERE id = $1", [documentId]);
    }
  });
}

// Lecture publique : statut, plafond atteint, liste.
async function getReferences(documentId) {
  const { rows } = await query(
    'SELECT references_status, references_truncated FROM documents WHERE id = $1',
    [documentId]
  );
  if (!rows[0]) throw documentNotFound();
  return {
    status: rows[0].references_status,
    truncated: rows[0].references_truncated,
    items: await listReferenceDtos(documentId),
  };
}

module.exports = { replaceManualReferences, requestExtraction, deleteReference, getReferences };
