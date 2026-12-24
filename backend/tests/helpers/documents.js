const request = require('supertest');
const { fixture, PNG, PPTX } = require('./files');

// Crée un document via l'API et renvoie sa représentation. Attend un statut 201.
async function createDoc(app, token, { title = 'Document', date = '2024-03-14', description, pdf = 'simple.pdf', ppt = false, image = false } = {}) {
  let req = request(app)
    .post('/api/documents')
    .set('Authorization', `Bearer ${token}`)
    .field('title', title)
    .field('date', date);
  if (description !== undefined) req = req.field('description', description);
  req = req.attach('pdf', fixture(pdf), pdf);
  if (ppt) req = req.attach('ppt', PPTX, 'diapos.pptx');
  if (image) req = req.attach('image', PNG, 'couverture.png');

  const res = await req;
  if (res.status !== 201) throw new Error(`création de test refusée (${res.status})`);
  return res.body;
}

module.exports = { createDoc };
