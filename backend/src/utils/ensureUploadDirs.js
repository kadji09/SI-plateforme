const fs = require('fs/promises');
const path = require('path');

const SUBDIRS = ['pdf', 'ppt', 'images'];

async function ensureUploadDirs(baseDir) {
  await fs.mkdir(baseDir, { recursive: true });
  await Promise.all(SUBDIRS.map((dir) => fs.mkdir(path.join(baseDir, dir), { recursive: true })));
}

module.exports = { ensureUploadDirs, SUBDIRS };
