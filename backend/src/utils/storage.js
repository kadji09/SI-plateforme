const fs = require('fs/promises');
const path = require('path');
const { config } = require('../config/env');

const KIND_DIRS = Object.freeze({ pdf: 'pdf', ppt: 'ppt', image: 'images' });

// Chemin absolu d'un fichier stocké. En base, on ne garde que le nom de fichier.
function storedPath(kind, filename) {
  return path.join(config.uploadDir, KIND_DIRS[kind], path.basename(filename));
}

// Supprime un fichier sans jamais faire échouer l'appelant. Le chemin n'est pas journalisé.
async function removeFile(absolutePath) {
  try {
    await fs.unlink(absolutePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.error(`Suppression de fichier impossible (${err.code || 'erreur'}).`);
    }
  }
}

async function removeStoredFile(kind, filename) {
  if (filename) await removeFile(storedPath(kind, filename));
}

// Fichiers écrits par multer pour une requête : { pdf: [file], ppt: [file], image: [file] }.
function uploadedFiles(files) {
  return files ? Object.values(files).flat() : [];
}

async function removeUploadedFiles(files) {
  await Promise.all(uploadedFiles(files).map((file) => removeFile(file.path)));
}

// Exécute l'action ; si elle échoue, supprime les fichiers reçus pour cette requête. Aucun orphelin.
async function withUploadCleanup(files, action) {
  try {
    return await action();
  } catch (err) {
    await removeUploadedFiles(files);
    throw err;
  }
}

module.exports = {
  KIND_DIRS,
  storedPath,
  removeFile,
  removeStoredFile,
  removeUploadedFiles,
  uploadedFiles,
  withUploadCleanup,
};
