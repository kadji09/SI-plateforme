// Exécuté dans un worker_thread : lit le PDF et calcule les références, sans bloquer le serveur.
const { parentPort, workerData } = require('worker_threads');
const { readLastPages } = require('./pdfTextReader');
const { parseReferences } = require('./referenceParser');

(async () => {
  try {
    const { pages } = await readLastPages(workerData.pdfPath, workerData.scanPages);
    parentPort.postMessage({ ok: true, result: parseReferences({ pages }) });
  } catch (err) {
    // Message générique : jamais de contenu du PDF.
    parentPort.postMessage({ ok: false, message: err.message || 'lecture impossible' });
  }
})();
