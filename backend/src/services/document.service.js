const { withTransaction } = require('../db/query');
const { AppError } = require('../utils/AppError');
const { buildPagination } = require('../utils/pagination');
const { removeStoredFile, withUploadCleanup } = require('../utils/storage');
const { parseWith } = require('../validators/parse');
const {
  createDocumentSchema,
  updateDocumentSchema,
} = require('../validators/document.validator');
const { validateUploads, buildFileMeta } = require('./fileValidation');
const { documentNotFound, assertCanManageDocument, withLockedDocument } = require('./document.access');
const { findDocumentRow, listMineRows, toDocumentDto } = require('./document.query');
const { scheduleExtraction } = require('./references/referenceExtraction.service');

const normalizeDescription = (value) => {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
};

async function loadDto(id) {
  const row = await findDocumentRow(id);
  if (!row) throw documentNotFound();
  return toDocumentDto(row);
}

async function createDocument(body, files, user) {
  const uploads = files || {};

  const created = await withUploadCleanup(uploads, async () => {
    const input = parseWith(createDocumentSchema, body);
    await validateUploads(uploads, { pdfRequired: true });

    const pdf = buildFileMeta(uploads.pdf[0]);
    const ppt = uploads.ppt ? buildFileMeta(uploads.ppt[0]) : null;
    const image = uploads.image ? buildFileMeta(uploads.image[0]) : null;

    const id = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO documents
           (title, description, doc_date,
            pdf_path, pdf_original_name, pdf_size,
            ppt_path, ppt_original_name, ppt_size,
            image_path, image_original_name, image_size,
            uploaded_by, references_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'pending')
         RETURNING id`,
        [
          input.title,
          normalizeDescription(input.description),
          input.date,
          pdf.storedName,
          pdf.originalName,
          pdf.size,
          ppt ? ppt.storedName : null,
          ppt ? ppt.originalName : null,
          ppt ? ppt.size : null,
          image ? image.storedName : null,
          image ? image.originalName : null,
          image ? image.size : null,
          user.id,
        ]
      );
      return rows[0].id;
    });

    return { id, pdfName: pdf.storedName };
  });

  // Après la transaction : une erreur de lecture ensuite ne supprime pas des fichiers déjà enregistrés.
  scheduleExtraction(created.id, created.pdfName);
  return loadDto(created.id);
}

async function listMine(user, queryParams) {
  const { rows, total } = await listMineRows(user.id, queryParams);
  return {
    data: rows.map(toDocumentDto),
    pagination: buildPagination({ page: queryParams.page, limit: queryParams.limit, total }),
  };
}

async function applyUpdate(id, input, uploads, user) {
  return withLockedDocument(id, user, async (client, row) => {
    const sets = [];
    const params = [id];
    const set = (column, value) => {
      params.push(value);
      sets.push(`${column} = $${params.length}`);
    };

    const obsolete = [];
    let pdfReplaced = false;
    let newPdfName = null;
    let referencesReset = 0;

    if (input.title !== undefined) set('title', input.title);
    if (input.date !== undefined) set('doc_date', input.date);
    if (input.description !== undefined) set('description', normalizeDescription(input.description));

    if (uploads.pdf) {
      const pdf = buildFileMeta(uploads.pdf[0]);
      set('pdf_path', pdf.storedName);
      set('pdf_original_name', pdf.originalName);
      set('pdf_size', pdf.size);
      obsolete.push({ kind: 'pdf', filename: row.pdf_path });

      // Nouveau PDF : les références de l'ancien ne correspondent plus, on repart d'une extraction.
      const counted = await client.query('SELECT COUNT(*)::int AS n FROM document_references WHERE document_id = $1', [id]);
      referencesReset = counted.rows[0].n;
      await client.query('DELETE FROM document_references WHERE document_id = $1', [id]);
      set('references_status', 'pending');
      set('references_extracted_at', null);
      set('references_truncated', false);

      pdfReplaced = true;
      newPdfName = pdf.storedName;
    }

    if (uploads.ppt) {
      const ppt = buildFileMeta(uploads.ppt[0]);
      set('ppt_path', ppt.storedName);
      set('ppt_original_name', ppt.originalName);
      set('ppt_size', ppt.size);
      if (row.ppt_path) obsolete.push({ kind: 'ppt', filename: row.ppt_path });
    } else if (input.removePpt && row.ppt_path) {
      set('ppt_path', null);
      set('ppt_original_name', null);
      set('ppt_size', null);
      obsolete.push({ kind: 'ppt', filename: row.ppt_path });
    }

    if (uploads.image) {
      const image = buildFileMeta(uploads.image[0]);
      set('image_path', image.storedName);
      set('image_original_name', image.originalName);
      set('image_size', image.size);
      if (row.image_path) obsolete.push({ kind: 'image', filename: row.image_path });
    } else if (input.removeImage && row.image_path) {
      set('image_path', null);
      set('image_original_name', null);
      set('image_size', null);
      obsolete.push({ kind: 'image', filename: row.image_path });
    }

    if (sets.length > 0) {
      sets.push('updated_at = now()');
      await client.query(`UPDATE documents SET ${sets.join(', ')} WHERE id = $1`, params);
    }

    return { obsolete, pdfReplaced, newPdfName, referencesReset };
  });
}

async function updateDocument(id, body, files, user) {
  const uploads = files || {};

  const outcome = await withUploadCleanup(uploads, async () => {
    const input = parseWith(updateDocumentSchema, body);
    const hasChange = input.title !== undefined
      || input.date !== undefined
      || input.description !== undefined
      || input.removePpt
      || input.removeImage
      || Object.keys(uploads).length > 0;
    if (!hasChange) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Aucune modification fournie.');
    }
    if (input.removePpt && uploads.ppt) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Données invalides.', [
        { field: 'removePpt', message: 'ne peut pas être combiné avec l’envoi d’un nouveau PowerPoint' },
      ]);
    }
    if (input.removeImage && uploads.image) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Données invalides.', [
        { field: 'removeImage', message: 'ne peut pas être combiné avec l’envoi d’une nouvelle image' },
      ]);
    }
    await validateUploads(uploads, { pdfRequired: false });

    // Contrôle des droits avant tout traitement de fichier coûteux (le verrou est repris dans applyUpdate).
    const current = await findDocumentRow(id);
    if (!current) throw documentNotFound();
    assertCanManageDocument(user, current);

    return applyUpdate(id, input, uploads, user);
  });

  // Après commit seulement : les anciens fichiers ne sont supprimés qu'une fois la base à jour.
  await Promise.all(outcome.obsolete.map((item) => removeStoredFile(item.kind, item.filename)));
  if (outcome.pdfReplaced) scheduleExtraction(id, outcome.newPdfName);

  const dto = await loadDto(id);
  return outcome.pdfReplaced ? { ...dto, referencesReset: outcome.referencesReset } : dto;
}

async function deleteDocument(id, user) {
  const obsolete = await withLockedDocument(id, user, async (client, row) => {
    await client.query('DELETE FROM documents WHERE id = $1', [id]);
    return [
      { kind: 'pdf', filename: row.pdf_path },
      { kind: 'ppt', filename: row.ppt_path },
      { kind: 'image', filename: row.image_path },
    ];
  });
  await Promise.all(obsolete.map((item) => removeStoredFile(item.kind, item.filename)));
}

module.exports = { createDocument, listMine, updateDocument, deleteDocument, loadDto };
