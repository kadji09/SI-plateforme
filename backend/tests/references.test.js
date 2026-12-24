const request = require('supertest');
const { createApp } = require('../src/app');
const { pool, resetDatabase, closePool } = require('./helpers/db');
const { createUser } = require('./helpers/fixtures');
const { tokenFor } = require('./helpers/api');
const { resetUploads } = require('./helpers/uploads');
const { fixture } = require('./helpers/files');
const { storedPath } = require('../src/utils/storage');
const {
  waitForExtractions,
  resumePendingExtractions,
} = require('../src/services/references/referenceExtraction.service');
const fs = require('fs/promises');

let app;
let tokenA;
let tokenB;
let tokenSuper;

beforeEach(async () => {
  await waitForExtractions();
  await resetDatabase();
  await resetUploads();
  app = createApp({ trustProxy: true });
  await createUser({ email: 'awa@exemple.cm', fullName: 'Awa Ngono' });
  await createUser({ email: 'ali@exemple.cm', fullName: 'Ali Mbarga' });
  await createUser({ email: 'prof@exemple.cm', fullName: 'Professeur', role: 'super_admin' });
  tokenA = await tokenFor(app, 'awa@exemple.cm');
  tokenB = await tokenFor(app, 'ali@exemple.cm');
  tokenSuper = await tokenFor(app, 'prof@exemple.cm');
});

afterAll(async () => {
  await waitForExtractions();
  await closePool();
});

// Crée un document avec le PDF donné, puis attend la fin de l'extraction.
async function uploadDocument(token, pdfName, title = 'Document de test') {
  const res = await request(app)
    .post('/api/documents')
    .set('Authorization', `Bearer ${token}`)
    .field('title', title)
    .field('date', '2024-03-14')
    .attach('pdf', fixture(pdfName), pdfName);
  expect(res.status).toBe(201);
  await waitForExtractions();
  return res.body.id;
}

async function statusOf(id) {
  const { rows } = await pool.query('SELECT references_status FROM documents WHERE id = $1', [id]);
  return rows[0].references_status;
}

async function refsOf(id) {
  const { rows } = await pool.query(
    'SELECT position, raw_text, authors, year, doi, url, confidence, source, page FROM document_references WHERE document_id = $1 ORDER BY position',
    [id]
  );
  return rows;
}

describe('extraction automatique à l’upload (vrais PDF)', () => {
  test('PDF de 10 pages avec section numérotée : 8 références en confiance haute, année et DOI extraits', async () => {
    const id = await uploadDocument(tokenA, 'refs-numbered-10p.pdf');

    expect(await statusOf(id)).toBe('done');
    const refs = await refsOf(id);
    expect(refs).toHaveLength(8);
    expect(refs.every((r) => r.confidence === 'high' && r.source === 'auto')).toBe(true);
    expect(refs[0]).toMatchObject({ position: 1, year: 2011, doi: '10.1234/abc.2015' });
    expect(refs[7].year).toBe(2018);
  });

  test('bibliographie en style auteur-date : entrées multi-lignes correctement recollées', async () => {
    const id = await uploadDocument(tokenA, 'refs-apa.pdf');

    const refs = await refsOf(id);
    expect(refs).toHaveLength(3);
    expect(refs[0].raw_text).toBe('Dupont, J. (2019). Une analyse de la récupération des sols en zone tropicale.');
    expect(refs[0]).toMatchObject({ year: 2019, authors: 'Dupont, J.' });
  });

  test('la section Annexe est exclue', async () => {
    const id = await uploadDocument(tokenA, 'refs-with-annex.pdf');
    const refs = await refsOf(id);
    expect(refs).toHaveLength(2);
    expect(refs.some((r) => r.raw_text.includes('Texte d’annexe'))).toBe(false);
  });

  test('pas de section de références mais entrées numérotées avec année : statut done, confiance basse', async () => {
    const id = await uploadDocument(tokenA, 'refs-no-section.pdf');
    const refs = await refsOf(id);
    expect(await statusOf(id)).toBe('done');
    expect(refs).toHaveLength(2);
    expect(refs.every((r) => r.confidence === 'low')).toBe(true);
  });

  test('aucune référence : statut none', async () => {
    const id = await uploadDocument(tokenA, 'refs-none.pdf');
    expect(await statusOf(id)).toBe('none');
    expect(await refsOf(id)).toHaveLength(0);
  });

  test('PDF sans texte (scan) : statut no_text', async () => {
    const id = await uploadDocument(tokenA, 'blank.pdf');
    expect(await statusOf(id)).toBe('no_text');
  });

  test('PDF de 2 pages : pas d’erreur, statut none', async () => {
    const id = await uploadDocument(tokenA, 'two-pages.pdf');
    expect(await statusOf(id)).toBe('none');
  });

  test('PDF dont le contenu est illisible (en-tête correct) : l’upload réussit, statut failed', async () => {
    const res = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('title', 'PDF abîmé')
      .field('date', '2024-03-14')
      .attach('pdf', Buffer.from('%PDF-1.4\nobjet cassé sans fin de fichier'), 'abime.pdf');
    expect(res.status).toBe(201);

    await waitForExtractions();
    expect(await statusOf(res.body.id)).toBe('failed');
  });

  test('remplacement du PDF : anciennes références supprimées, nouvelle extraction, referencesReset renvoyé', async () => {
    const id = await uploadDocument(tokenA, 'refs-replace-3.pdf');
    expect(await refsOf(id)).toHaveLength(3);

    const res = await request(app)
      .patch(`/api/documents/${id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('pdf', fixture('refs-replace-5.pdf'), 'v2.pdf');

    expect(res.status).toBe(200);
    expect(res.body.referencesReset).toBe(3);
    await waitForExtractions();
    expect(await refsOf(id)).toHaveLength(5);
    expect(await statusOf(id)).toBe('done');
  });
});

describe('PUT /api/documents/:id/references : relecture manuelle', () => {
  test('propriétaire : remplace la liste, source manual, confiance haute', async () => {
    const id = await uploadDocument(tokenA, 'refs-none.pdf');

    const res = await request(app)
      .put(`/api/documents/${id}/references`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        items: [
          { rawText: 'Rapport manuel, 2021.', year: 2021, url: 'https://exemple.cm/rapport' },
          { rawText: 'Second texte relu', doi: '10.5555/xyz' },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('done');
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items[0]).toMatchObject({ position: 1, source: 'manual', confidence: 'high', year: 2021 });

    const stored = await refsOf(id);
    expect(stored.map((r) => r.source)).toEqual(['manual', 'manual']);
  });

  test('liste vidée : statut none', async () => {
    const id = await uploadDocument(tokenA, 'refs-numbered-10p.pdf');
    const res = await request(app)
      .put(`/api/documents/${id}/references`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ items: [] });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('none');
  });

  test('un autre admin : 403', async () => {
    const id = await uploadDocument(tokenA, 'refs-none.pdf');
    const res = await request(app)
      .put(`/api/documents/${id}/references`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ items: [{ rawText: 'Détournée' }] });
    expect(res.status).toBe(403);
  });

  test('le super admin peut modifier les références d’un autre admin', async () => {
    const id = await uploadDocument(tokenA, 'refs-none.pdf');
    const res = await request(app)
      .put(`/api/documents/${id}/references`)
      .set('Authorization', `Bearer ${tokenSuper}`)
      .send({ items: [{ rawText: 'Corrigée par le professeur' }] });
    expect(res.status).toBe(200);
  });

  test('URL javascript: : 400, rien n’est enregistré', async () => {
    const id = await uploadDocument(tokenA, 'refs-none.pdf');
    const res = await request(app)
      .put(`/api/documents/${id}/references`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ items: [{ rawText: 'Lien piégé', url: 'javascript:alert(1)' }] });

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('items.0.url');
    expect(await refsOf(id)).toHaveLength(0);
  });

  test('pendant une extraction : 409 EXTRACTION_IN_PROGRESS', async () => {
    const id = await uploadDocument(tokenA, 'refs-none.pdf');
    await pool.query("UPDATE documents SET references_status = 'pending' WHERE id = $1", [id]);

    const res = await request(app)
      .put(`/api/documents/${id}/references`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ items: [{ rawText: 'Trop tôt' }] });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EXTRACTION_IN_PROGRESS');
  });
});

describe('plafond de 200 références et limite JSON', () => {
  test('plus de 200 entrées : 200 enregistrées, references_truncated à true', async () => {
    const id = await uploadDocument(tokenA, 'refs-truncated.pdf');
    const { rows } = await pool.query('SELECT references_truncated FROM documents WHERE id = $1', [id]);
    expect(rows[0].references_truncated).toBe(true);
    expect(await refsOf(id)).toHaveLength(200);
  });

  test('sous le plafond : references_truncated à false', async () => {
    const id = await uploadDocument(tokenA, 'refs-numbered-10p.pdf');
    const { rows } = await pool.query('SELECT references_truncated FROM documents WHERE id = $1', [id]);
    expect(rows[0].references_truncated).toBe(false);
  });

  test('relecture de 200 références (plus de 100 Ko) : acceptée sur PUT …/references', async () => {
    const id = await uploadDocument(tokenA, 'refs-none.pdf');
    const items = Array.from({ length: 200 }, (_, i) => ({ rawText: `Référence ${i} `.padEnd(600, 'x') }));
    const body = JSON.stringify({ items });
    expect(Buffer.byteLength(body)).toBeGreaterThan(100 * 1024);

    const res = await request(app)
      .put(`/api/documents/${id}/references`)
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Content-Type', 'application/json')
      .send(body);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(200);
  });

  test('la limite de 100 Ko reste en vigueur sur les autres routes', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'x@exemple.cm', password: 'x'.repeat(150 * 1024) }));
    expect(res.status).toBe(413);
  });
});

describe('POST /api/documents/:id/references/extract et DELETE une référence', () => {
  test('relance l’extraction : 202, les références manuelles sont remplacées par l’extraction', async () => {
    const id = await uploadDocument(tokenA, 'refs-apa.pdf');
    await request(app)
      .put(`/api/documents/${id}/references`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ items: [{ rawText: 'Entrée manuelle' }] });

    const res = await request(app)
      .post(`/api/documents/${id}/references/extract`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(202);

    await waitForExtractions();
    const refs = await refsOf(id);
    expect(refs).toHaveLength(3);
    expect(refs.every((r) => r.source === 'auto')).toBe(true);
  });

  test('suppression d’une référence : 204, puis 404 pour une référence déjà supprimée', async () => {
    const id = await uploadDocument(tokenA, 'refs-apa.pdf');
    const { rows } = await pool.query('SELECT id FROM document_references WHERE document_id = $1 ORDER BY position LIMIT 1', [id]);

    const ok = await request(app)
      .delete(`/api/documents/${id}/references/${rows[0].id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(ok.status).toBe(204);
    expect(await refsOf(id)).toHaveLength(2);

    const again = await request(app)
      .delete(`/api/documents/${id}/references/${rows[0].id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('REFERENCE_NOT_FOUND');
  });

  test('référence d’un autre document : 404, et un admin non propriétaire reçoit 403', async () => {
    const autre = await uploadDocument(tokenB, 'refs-apa.pdf', 'Doc d’Ali');
    const { rows } = await pool.query('SELECT id FROM document_references WHERE document_id = $1 LIMIT 1', [autre]);
    const mine = await uploadDocument(tokenA, 'refs-none.pdf');

    const wrongDoc = await request(app)
      .delete(`/api/documents/${mine}/references/${rows[0].id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(wrongDoc.status).toBe(404);

    const notOwner = await request(app)
      .delete(`/api/documents/${autre}/references/${rows[0].id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(notOwner.status).toBe(403);
  });
});

describe('reprise au démarrage', () => {
  test('un document resté en pending est relancé et terminé', async () => {
    const id = await uploadDocument(tokenA, 'refs-apa.pdf');
    // Simule un arrêt du serveur : fichier présent, références effacées, statut pending.
    const { rows } = await pool.query('SELECT pdf_path FROM documents WHERE id = $1', [id]);
    await pool.query('DELETE FROM document_references WHERE document_id = $1', [id]);
    await pool.query("UPDATE documents SET references_status = 'pending' WHERE id = $1", [id]);
    expect(await fs.access(storedPath('pdf', rows[0].pdf_path)).then(() => true)).toBe(true);

    const relaunched = await resumePendingExtractions();
    expect(relaunched).toBe(1);
    await waitForExtractions();

    expect(await statusOf(id)).toBe('done');
    expect(await refsOf(id)).toHaveLength(3);
  });
});
