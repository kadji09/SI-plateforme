const request = require('supertest');
const { createApp } = require('../src/app');
const { pool, resetDatabase, closePool } = require('./helpers/db');
const { createUser } = require('./helpers/fixtures');
const { tokenFor } = require('./helpers/api');
const { resetUploads, fileExists } = require('./helpers/uploads');
const { createDoc } = require('./helpers/documents');
const { waitForExtractions } = require('../src/services/references/referenceExtraction.service');
const { storedPath } = require('../src/utils/storage');
const { config } = require('../src/config/env');

const FRONT = config.frontendUrl;
let app;
let token;

beforeEach(async () => {
  await waitForExtractions();
  await resetDatabase();
  await resetUploads();
  app = createApp({ trustProxy: true });
  await createUser({ email: 'awa@exemple.cm', fullName: 'Awa Ngono' });
  token = await tokenFor(app, 'awa@exemple.cm');
});

afterAll(async () => {
  await waitForExtractions();
  await closePool();
});

// Jeu de données commun : quatre documents sur trois années.
async function seedCatalog() {
  const bilan = await createDoc(app, token, { title: 'Bilan énergie 2024', date: '2024-03-14', ppt: true });
  const rapport = await createDoc(app, token, { title: 'Rapport annuel', date: '2023-05-01' });
  const plan = await createDoc(app, token, {
    title: 'Plan stratégique', date: '2025-01-10', ppt: true, image: true,
    description: 'Compte rendu du forum des étudiants',
  });
  const note = await createDoc(app, token, { title: 'Note sur l’eau', date: '2024-10-02', image: true });
  return { bilan, rapport, plan, note };
}

describe('GET /api/documents : catalogue public', () => {
  test('accessible sans token, pagination par défaut (12), DTO sans chemin disque', async () => {
    await seedCatalog();
    const res = await request(app).get('/api/documents');

    expect(res.status).toBe(200);
    expect(res.body.pagination).toEqual({ page: 1, limit: 12, total: 4, totalPages: 1 });
    expect(res.body.data).toHaveLength(4);
    expect(res.body.data[0]).toHaveProperty('pdf.url');
    // Le nom d'origine (simple.pdf) est attendu ; ce qui ne doit jamais sortir, ce sont les chemins disque.
    expect(JSON.stringify(res.body)).not.toMatch(/uploads|\/home\//);
  });

  test('pagination : page et limit respectés', async () => {
    await seedCatalog();
    const res = await request(app).get('/api/documents?page=2&limit=3');
    expect(res.body.pagination).toEqual({ page: 2, limit: 3, total: 4, totalPages: 2 });
    expect(res.body.data).toHaveLength(1);
  });

  test('filtre year et hasPpt', async () => {
    await seedCatalog();
    const y2024 = await request(app).get('/api/documents?year=2024');
    expect(y2024.body.data.map((d) => d.year)).toEqual([2024, 2024]);

    const avecPpt = await request(app).get('/api/documents?hasPpt=true');
    expect(avecPpt.body.pagination.total).toBe(2);
    expect(avecPpt.body.data.every((d) => d.ppt !== null)).toBe(true);

    const sansPpt = await request(app).get('/api/documents?hasPpt=false');
    expect(sansPpt.body.data.every((d) => d.ppt === null)).toBe(true);
  });

  test('tri : date_desc par défaut, date_asc, title_asc', async () => {
    await seedCatalog();
    const dateDesc = await request(app).get('/api/documents');
    expect(dateDesc.body.data[0].date).toBe('2025-01-10');

    const dateAsc = await request(app).get('/api/documents?sort=date_asc');
    expect(dateAsc.body.data[0].date).toBe('2023-05-01');

    const titre = await request(app).get('/api/documents?sort=title_asc');
    expect(titre.body.data[0].title).toBe('Bilan énergie 2024');
  });

  test('recherche q insensible aux accents : « energie » trouve « énergie », « strategique » trouve « stratégique »', async () => {
    await seedCatalog();
    const energie = await request(app).get('/api/documents?q=energie');
    expect(energie.body.data.map((d) => d.title)).toEqual(['Bilan énergie 2024']);

    const majuscules = await request(app).get('/api/documents?q=ÉNERGIE');
    expect(majuscules.body.pagination.total).toBe(1);

    const strategique = await request(app).get('/api/documents?q=strategique');
    expect(strategique.body.data.map((d) => d.title)).toEqual(['Plan stratégique']);
  });

  test('recherche q dans la description', async () => {
    await seedCatalog();
    const res = await request(app).get('/api/documents?q=forum');
    expect(res.body.data.map((d) => d.title)).toEqual(['Plan stratégique']);
  });

  test('recherche sans résultat : total 0, data vide', async () => {
    await seedCatalog();
    const res = await request(app).get('/api/documents?q=introuvable');
    expect(res.body.pagination.total).toBe(0);
    expect(res.body.data).toEqual([]);
  });

  test('paramètres invalides : 400', async () => {
    const trop = await request(app).get('/api/documents?limit=500');
    const tri = await request(app).get('/api/documents?sort=n_importe_quoi');
    const annee = await request(app).get('/api/documents?year=1900');
    for (const res of [trop, tri, annee]) {
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });
});

describe('GET /api/documents/years et /api/documents/:id', () => {
  test('années avec leur nombre de documents, décroissantes', async () => {
    await seedCatalog();
    const res = await request(app).get('/api/documents/years');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { year: 2025, count: 1 },
      { year: 2024, count: 2 },
      { year: 2023, count: 1 },
    ]);
  });

  test('détail d’un document : 200 ; inconnu : 404 ; identifiant invalide : 400', async () => {
    const { bilan } = await seedCatalog();
    const ok = await request(app).get(`/api/documents/${bilan.id}`);
    expect(ok.status).toBe(200);
    expect(ok.body.id).toBe(bilan.id);

    const inconnu = await request(app).get('/api/documents/99999');
    expect(inconnu.status).toBe(404);
    expect(inconnu.body.error.code).toBe('DOCUMENT_NOT_FOUND');

    const invalide = await request(app).get('/api/documents/abc');
    expect(invalide.status).toBe(400);
  });
});

describe('fichiers publics', () => {
  test('PDF affiché dans le navigateur : application/pdf, sans attachment', async () => {
    const { rapport } = await seedCatalog();
    const res = await request(app).get(`/api/documents/${rapport.id}/pdf`).buffer(true).parse((r, cb) => {
      const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks)));
    });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    expect(res.headers['content-disposition']).toBeUndefined();
    expect(res.body.slice(0, 5).toString()).toBe('%PDF-');
  });

  test('PDF avec ?download=1 : attachment avec le nom d’origine', async () => {
    const { rapport } = await seedCatalog();
    const res = await request(app).get(`/api/documents/${rapport.id}/pdf?download=1`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="simple\.pdf"/);
  });

  test('requête Range : réponse partielle 206 (reprise et aperçu)', async () => {
    const { rapport } = await seedCatalog();
    const res = await request(app).get(`/api/documents/${rapport.id}/pdf`).set('Range', 'bytes=0-7');
    expect(res.status).toBe(206);
    expect(res.headers['content-range']).toMatch(/^bytes 0-7\//);
  });

  test('PowerPoint : téléchargement avec le nom d’origine ; absent : 404 FILE_NOT_FOUND', async () => {
    const { bilan, rapport } = await seedCatalog();
    const ok = await request(app).get(`/api/documents/${bilan.id}/ppt`);
    expect(ok.status).toBe(200);
    expect(ok.headers['content-disposition']).toMatch(/attachment; filename="diapos\.pptx"/);

    const absent = await request(app).get(`/api/documents/${rapport.id}/ppt`);
    expect(absent.status).toBe(404);
    expect(absent.body.error.code).toBe('FILE_NOT_FOUND');
  });

  test('image de profil : affichée ; absente : 404', async () => {
    const { plan, rapport } = await seedCatalog();
    const ok = await request(app).get(`/api/documents/${plan.id}/image`);
    expect(ok.status).toBe(200);
    expect(ok.headers['content-type']).toMatch(/image\/png/);

    const absente = await request(app).get(`/api/documents/${rapport.id}/image`);
    expect(absente.status).toBe(404);
  });

  test('fichier absent du disque alors que la ligne existe : 404 FILE_NOT_FOUND', async () => {
    const { rapport } = await seedCatalog();
    const { rows } = await pool.query('SELECT pdf_path FROM documents WHERE id = $1', [rapport.id]);
    const { promises: fs } = require('fs');
    await fs.unlink(storedPath('pdf', rows[0].pdf_path));
    expect(await fileExists(storedPath('pdf', rows[0].pdf_path))).toBe(false);

    const res = await request(app).get(`/api/documents/${rapport.id}/pdf`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('FILE_NOT_FOUND');
  });
});

describe('GET /api/stats et lecture publique des références', () => {
  test('statistiques : totaux, documents avec PowerPoint, années couvertes, 4 derniers', async () => {
    await seedCatalog();
    const res = await request(app).get('/api/stats');

    expect(res.status).toBe(200);
    expect(res.body.totalDocuments).toBe(4);
    expect(res.body.withPpt).toBe(2);
    expect(res.body.yearsCovered).toBe(3);
    expect(res.body.latest).toHaveLength(4);
    expect(res.body.latest[0].title).toBe('Note sur l’eau');
  });

  test('références publiques : statut, plafond et liste, sans authentification', async () => {
    const { rapport } = await seedCatalog();
    await waitForExtractions();
    const res = await request(app).get(`/api/documents/${rapport.id}/references`);
    expect(res.status).toBe(200);
    // simple.pdf ne contient qu'une ligne (moins de 50 caractères) : statut no_text, comme le prévoit le cahier.
    expect(res.body).toEqual({ status: 'no_text', truncated: false, items: [] });
  });

  test('références d’un document inconnu : 404', async () => {
    const res = await request(app).get('/api/documents/99999/references');
    expect(res.status).toBe(404);
  });
});

describe('routes protégées et ordre des routes', () => {
  test('/mine reste protégé (401 sans token), alors que /years et /:id sont publics', async () => {
    await seedCatalog();
    expect((await request(app).get('/api/documents/mine')).status).toBe(401);
    expect((await request(app).get('/api/documents/years')).status).toBe(200);
  });
});

describe('sécurité HTTP : CORS et helmet', () => {
  test('origine du frontend autorisée, autre origine refusée', async () => {
    const ok = await request(app).get('/api/documents').set('Origin', FRONT);
    expect(ok.headers['access-control-allow-origin']).toBe(FRONT);

    // cors renvoie toujours l'origine configurée (pas celle demandée) : le navigateur bloque donc l'appel d'un autre site.
    const autre = await request(app).get('/api/documents').set('Origin', 'https://site-malveillant.example');
    expect(autre.headers['access-control-allow-origin']).toBe(FRONT);
    expect(autre.headers['access-control-allow-origin']).not.toBe('https://site-malveillant.example');
  });

  test('préflight : Authorization autorisé pour l’origine du frontend', async () => {
    const res = await request(app)
      .options('/api/documents')
      .set('Origin', FRONT)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Authorization');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-headers'].toLowerCase()).toContain('authorization');
  });

  test('helmet : nosniff et CORP cross-origin (images et PDF affichables par le frontend)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
