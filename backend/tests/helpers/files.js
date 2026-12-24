const fs = require('fs');
const path = require('path');

// PDF de test versionnés (générés par tests/fixtures/pdfs/generate.js).
const FIXTURES_DIR = path.join(__dirname, '..', 'fixtures', 'pdfs');
const fixture = (name) => fs.readFileSync(path.join(FIXTURES_DIR, name));

// Signatures minimales : suffisent aux contrôles d'en-tête.
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const PPT = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(64)]);
const PPTX = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(64)]);

module.exports = { fixture, PNG, PPT, PPTX };
