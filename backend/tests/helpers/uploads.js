const fs = require('fs/promises');
const path = require('path');
const { config } = require('../../src/config/env');
const { ensureUploadDirs } = require('../../src/utils/ensureUploadDirs');

const SUBDIRS = ['pdf', 'ppt', 'images'];

function assertTestUploadDir() {
  if (config.env !== 'test' || !/test/i.test(config.uploadDir)) {
    throw new Error('Refus de vider le dossier d’upload : ce n’est pas le dossier de test.');
  }
}

async function resetUploads() {
  assertTestUploadDir();
  await fs.rm(config.uploadDir, { recursive: true, force: true });
  await ensureUploadDirs(config.uploadDir);
}

// Liste tous les fichiers présents dans les dossiers d'upload (pour vérifier l'absence d'orphelins).
async function storedFiles() {
  const found = [];
  for (const sub of SUBDIRS) {
    const names = await fs.readdir(path.join(config.uploadDir, sub));
    names.forEach((name) => found.push(path.join(config.uploadDir, sub, name)));
  }
  return found;
}

const fileExists = (absolutePath) => fs.access(absolutePath).then(() => true, () => false);

module.exports = { resetUploads, storedFiles, fileExists };
