const fs = require('fs/promises');
const path = require('path');
const { config } = require('../config/env');
const { AppError } = require('../utils/AppError');

const HEADER_BYTES = 1024;

const RULES = Object.freeze({
  pdf: {
    label: 'PDF',
    extensions: ['.pdf'],
    mimeTypes: ['application/pdf'],
    maxBytes: config.upload.maxPdfBytes,
  },
  ppt: {
    label: 'PowerPoint',
    extensions: ['.ppt', '.pptx'],
    // application/octet-stream est souvent envoyé par les navigateurs : c'est la signature qui décide.
    mimeTypes: [
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/octet-stream',
    ],
    maxBytes: config.upload.maxPptBytes,
  },
  image: {
    label: 'image',
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: config.upload.maxImageBytes,
  },
});

const PPT_KIND_BY_EXTENSION = { '.ppt': 'ole', '.pptx': 'zip' };
const IMAGE_KIND_BY_EXTENSION = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp' };

const extensionOf = (name) => path.extname(String(name)).toLowerCase();

function detectSignature(head) {
  if (head.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return 'ole';
  if (head.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) return 'zip';
  if (head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpeg';
  if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (head.length >= 12 && head.subarray(0, 4).toString('latin1') === 'RIFF'
    && head.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  // %PDF- doit apparaître dans les premiers octets (certains PDF ont un préfixe).
  if (head.indexOf('%PDF-') !== -1) return 'pdf';
  return null;
}

async function readHead(absolutePath) {
  const handle = await fs.open(absolutePath, 'r');
  try {
    const buffer = Buffer.alloc(HEADER_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, HEADER_BYTES, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

const formatMegabytes = (bytes) => `${Math.round((bytes / (1024 * 1024)) * 10) / 10} Mo`;

function expectedSignature(kind, extension) {
  if (kind === 'pdf') return 'pdf';
  if (kind === 'ppt') return PPT_KIND_BY_EXTENSION[extension];
  return IMAGE_KIND_BY_EXTENSION[extension];
}

async function validateUpload(kind, file) {
  const rule = RULES[kind];
  if (file.size > rule.maxBytes) {
    throw new AppError(413, 'FILE_TOO_LARGE',
      `Le fichier ${rule.label} dépasse la taille maximale de ${formatMegabytes(rule.maxBytes)}.`);
  }

  const extension = extensionOf(file.originalname);
  if (!rule.extensions.includes(extension)) {
    throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', `Extension non autorisée pour un fichier ${rule.label}.`);
  }
  if (!rule.mimeTypes.includes(file.mimetype)) {
    throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', `Type de fichier non autorisé pour un fichier ${rule.label}.`);
  }

  const detected = detectSignature(await readHead(file.path));
  if (detected !== expectedSignature(kind, extension)) {
    throw new AppError(415, 'UNSUPPORTED_FILE_TYPE',
      `Le contenu du fichier ne correspond pas à un fichier ${rule.label} valide.`);
  }
}

// Vérifie les fichiers reçus. pdfRequired : le PDF est obligatoire (création uniquement).
async function validateUploads(files, { pdfRequired }) {
  const uploads = files || {};
  if (pdfRequired && !uploads.pdf) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Données invalides.', [
      { field: 'pdf', message: 'est obligatoire' },
    ]);
  }
  for (const kind of ['pdf', 'ppt', 'image']) {
    if (uploads[kind]) await validateUpload(kind, uploads[kind][0]);
  }
}

// Nom d'origine nettoyé : pas de chemin, pas de caractères de contrôle, 200 caractères maximum.
function sanitizeFilename(name) {
  const cleaned = path
    .basename(String(name))
    .replace(/[\u0000-\u001f\u007f<>:"\\|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
  return cleaned || 'fichier';
}

function buildFileMeta(file) {
  return {
    storedName: file.filename,
    originalName: sanitizeFilename(file.originalname),
    size: file.size,
  };
}

module.exports = { RULES, validateUploads, buildFileMeta, sanitizeFilename, detectSignature };
