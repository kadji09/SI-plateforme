// Délai d'extraction volontairement très court : chaque extraction dépasse le délai, le statut doit être « failed ».
process.env.EXTRACTION_TIMEOUT_MS = '1';

const request = require('supertest');
const { createApp } = require('../src/app');
const { pool, resetDatabase, closePool } = require('./helpers/db');
const { createUser } = require('./helpers/fixtures');
const { tokenFor } = require('./helpers/api');
const { resetUploads } = require('./helpers/uploads');
const { fixture } = require('./helpers/files');
const { waitForExtractions } = require('../src/services/references/referenceExtraction.service');

let app;
let token;

beforeEach(async () => {
  await waitForExtractions();
  await resetDatabase();
  await resetUploads();
  app = createApp({ trustProxy: true });
  await createUser({ email: 'awa@exemple.cm' });
  token = await tokenFor(app, 'awa@exemple.cm');
});

afterAll(async () => {
  await waitForExtractions();
  await closePool();
});

test('délai dépassé : l’upload réussit, l’extraction passe en « failed », sans références', async () => {
  const res = await request(app)
    .post('/api/documents')
    .set('Authorization', `Bearer ${token}`)
    .field('title', 'Délai trop court')
    .field('date', '2024-03-14')
    .attach('pdf', fixture('refs-numbered-10p.pdf'), 'long.pdf');
  expect(res.status).toBe(201);

  await waitForExtractions();
  const { rows } = await pool.query(
    'SELECT references_status, references_truncated, (SELECT COUNT(*)::int FROM document_references WHERE document_id = $1) AS n FROM documents WHERE id = $1',
    [res.body.id]
  );
  expect(rows[0]).toMatchObject({ references_status: 'failed', references_truncated: false, n: 0 });
});
