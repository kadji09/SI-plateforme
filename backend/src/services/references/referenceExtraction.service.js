const { config } = require('../../config/env');
const { query, withTransaction } = require('../../db/query');
const { storedPath } = require('../../utils/storage');
const { insertReferenceRows } = require('./reference.repository');
const { extractReferencesInWorker } = require('./extractionRunner');

// Extractions en cours, une par document (dédoublonnées).
const jobs = new Map();

function extractFromFile(pdfFilename) {
  return extractReferencesInWorker(storedPath('pdf', pdfFilename), {
    scanPages: config.references.scanPages,
    timeoutMs: config.references.timeoutMs,
  });
}

// Enregistre le résultat seulement si le PDF n'a pas été remplacé ni le document supprimé entre-temps.
async function saveOutcome(documentId, pdfFilename, outcome) {
  await withTransaction(async (client) => {
    const { rows } = await client.query('SELECT pdf_path FROM documents WHERE id = $1 FOR UPDATE', [documentId]);
    if (!rows[0] || rows[0].pdf_path !== pdfFilename) return;

    await client.query('DELETE FROM document_references WHERE document_id = $1', [documentId]);
    if (outcome.items.length > 0) await insertReferenceRows(client, documentId, outcome.items, 'auto');
    await client.query(
      `UPDATE documents
          SET references_status = $2, references_truncated = $3, references_extracted_at = now()
        WHERE id = $1`,
      [documentId, outcome.status, outcome.truncated === true]
    );
  });
}

async function runExtraction(documentId, pdfFilename) {
  let outcome;
  try {
    outcome = await extractFromFile(pdfFilename);
  } catch (err) {
    // Le message ne contient jamais le texte du PDF.
    console.error(`[références] document ${documentId} : extraction échouée (${err.message}).`);
    outcome = { status: 'failed', items: [], truncated: false };
  }
  await saveOutcome(documentId, pdfFilename, outcome);
}

// Lance l'extraction en arrière-plan : ne bloque jamais l'appelant.
function scheduleExtraction(documentId, pdfFilename) {
  if (jobs.has(documentId)) return;
  const job = runExtraction(documentId, pdfFilename)
    .catch((err) => console.error(`[références] document ${documentId} : erreur inattendue (${err.message}).`))
    .finally(() => jobs.delete(documentId));
  jobs.set(documentId, job);
}

// Au démarrage : relance les documents restés en attente.
async function resumePendingExtractions() {
  const { rows } = await query("SELECT id, pdf_path FROM documents WHERE references_status = 'pending'");
  rows.forEach((row) => scheduleExtraction(row.id, row.pdf_path));
  return rows.length;
}

// Utilisé par les tests : attend la fin des extractions en cours.
async function waitForExtractions() {
  while (jobs.size > 0) {
    await Promise.allSettled([...jobs.values()]);
  }
}

module.exports = { scheduleExtraction, resumePendingExtractions, waitForExtractions };
