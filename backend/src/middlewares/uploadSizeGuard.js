const { config } = require('../config/env');
const { AppError } = require('../utils/AppError');

const MAX_TOTAL_BYTES = config.upload.maxPdfBytes + config.upload.maxPptBytes + config.upload.maxImageBytes;

// Refus immédiat, avant multer : si la requête déclare plus que la somme des trois limites, rien n'est écrit.
function rejectOversizedUpload(req, res, next) {
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > MAX_TOTAL_BYTES) {
    res.set('Connection', 'close');
    return next(new AppError(413, 'FILE_TOO_LARGE', 'La requête dépasse la taille maximale autorisée pour les fichiers.'));
  }
  return next();
}

module.exports = { rejectOversizedUpload, MAX_TOTAL_BYTES };
