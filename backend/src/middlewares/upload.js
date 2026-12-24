const crypto = require('crypto');
const path = require('path');
const multer = require('multer');
const { config } = require('../config/env');
const { AppError } = require('../utils/AppError');
const { KIND_DIRS } = require('../utils/storage');
const { RULES } = require('../services/fileValidation');

const extensionOf = (name) => path.extname(String(name)).toLowerCase();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(config.uploadDir, KIND_DIRS[file.fieldname])),
  // Nom aléatoire : le nom d'origine n'est jamais utilisé sur le disque.
  filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${extensionOf(file.originalname)}`),
});

// Refus précoce (avant écriture) des champs inconnus et des extensions interdites.
function fileFilter(req, file, cb) {
  const rule = RULES[file.fieldname];
  if (!rule) {
    return cb(new AppError(400, 'UNEXPECTED_FILE', `Champ de fichier inattendu : ${file.fieldname}.`));
  }
  if (!rule.extensions.includes(extensionOf(file.originalname))) {
    return cb(new AppError(415, 'UNSUPPORTED_FILE_TYPE', `Extension non autorisée pour un fichier ${rule.label}.`));
  }
  return cb(null, true);
}

// Multer ne connaît qu'une limite globale : on prend la plus grande, puis chaque type est vérifié après écriture.
const largestAllowedBytes = Math.max(
  config.upload.maxPdfBytes,
  config.upload.maxPptBytes,
  config.upload.maxImageBytes
);

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: largestAllowedBytes, files: 3, fields: 10 },
});

const documentFields = upload.fields([
  { name: 'pdf', maxCount: 1 },
  { name: 'ppt', maxCount: 1 },
  { name: 'image', maxCount: 1 },
]);

function translateUploadError(err) {
  if (err instanceof AppError) return err;
  if (err.code === 'LIMIT_FILE_SIZE') {
    return new AppError(413, 'FILE_TOO_LARGE', 'Un fichier dépasse la taille maximale autorisée.');
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return new AppError(400, 'UNEXPECTED_FILE', 'Champ de fichier inattendu.');
  }
  if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_FIELD_COUNT' || err.code === 'LIMIT_PART_COUNT') {
    return new AppError(400, 'TOO_MANY_PARTS', 'La requête contient trop de fichiers ou de champs.');
  }
  if (err.code === 'LIMIT_FIELD_VALUE' || err.code === 'LIMIT_FIELD_KEY') {
    return new AppError(400, 'FIELD_TOO_LARGE', 'Un champ de la requête est trop long.');
  }
  return new AppError(400, 'INVALID_MULTIPART', 'Requête multipart invalide.');
}

// Middleware : reçoit les fichiers pdf, ppt et image, et traduit les erreurs multer en erreurs de l'API.
function uploadDocumentFiles(req, res, next) {
  documentFields(req, res, (err) => next(err ? translateUploadError(err) : undefined));
}

module.exports = { uploadDocumentFiles };
