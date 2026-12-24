const request = require('supertest');
const { createApp } = require('../src/app');
const { pool, resetDatabase, closePool } = require('./helpers/db');
const { createUser } = require('./helpers/fixtures');
const { tokenFor } = require('./helpers/api');
const { resetUploads, storedFiles, fileExists } = require('./helpers/uploads');
const { fixture, PNG, PPT, PPTX } = require('./helpers/files');
const { waitForExtractions } = require('../src/services/references/referenceExtraction.service');
const { storedPath } = require('../src/utils/storage');

const MB = 1024 * 1024;
let app;
let tokenA;
let tokenB;
let tokenSuper;
let validPdf;

beforeAll(() => {
  validPdf = fixture('simple.pdf');
});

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

const pdf = (buffer = validPdf, name = 'rapport.pdf') => ({ buffer, filename: name });

// Envoie une création de document multipart avec les champs et fichiers donnés.
function postDocument(token, { fields = {}, files = {} }) {
  let req = request(app).post('/api/documents').set('Authorization', `Bearer ${token}`);
  for (const [key, value] of Object.entries(fields)) req = req.field(key, value);
  for (const [name, file] of Object.entries(files)) req = req.attach(name, file.buffer, file.filename);
  return req;
}

const validFields = (extra = {}) => ({ title: 'Rapport annuel 2024', date: '2024-03-14', ...extra });

async function createDocument(token = tokenA, options = {}) {
  const res = await postDocument(token, {
    fields: validFields(options.fields),
    files: { pdf: pdf(options.pdfBuffer, options.pdfName), ...(options.files || {}) },
  });
  expect(res.status).toBe(201);
  return res.body;
}

async function pathsOf(id) {
  const { rows } = await pool.query('SELECT pdf_path, ppt_path, image_path FROM documents WHERE id = $1', [id]);
  return rows[0];
}

describe('POST /api/documents : création', () => {
  test('création complète (PDF, PowerPoint, image) : 201, fichiers enregistrés, sans chemin disque exposé', async () => {
    const res = await postDocument(tokenA, {
      fields: validFields({ description: 'Bilan de l’année' }),
      files: {
        pdf: pdf(),
        ppt: { buffer: PPTX, filename: 'diapos.pptx' },
        image: { buffer: PNG, filename: 'couverture.png' },
      },
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: 'Rapport annuel 2024',
      description: 'Bilan de l’année',
      date: '2024-03-14',
      year: 2024,
      pdf: { name: 'rapport.pdf', url: `/api/documents/${res.body.id}/pdf` },
      ppt: { name: 'diapos.pptx', url: `/api/documents/${res.body.id}/ppt` },
      image: { url: `/api/documents/${res.body.id}/image` },
      uploadedBy: { fullName: 'Awa Ngono' },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/uploads|\/home\//);
    expect(await storedFiles()).toHaveLength(3);
  });

  test('PDF manquant : 400 avec le détail du champ pdf, aucun fichier orphelin', async () => {
    const res = await postDocument(tokenA, {
      fields: validFields(),
      files: { ppt: { buffer: PPTX, filename: 'diapos.pptx' }, image: { buffer: PNG, filename: 'c.png' } },
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'pdf' })]);
    expect(await storedFiles()).toHaveLength(0);
  });

  test('faux PDF (mauvaise signature) : 415, aucun fichier orphelin', async () => {
    const res = await postDocument(tokenA, {
      fields: validFields(),
      files: {
        pdf: pdf(Buffer.from('Ceci n’est pas un PDF du tout'), 'faux.pdf'),
        image: { buffer: PNG, filename: 'c.png' },
      },
    });

    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    expect(await storedFiles()).toHaveLength(0);
  });

  test('PDF trop lourd (plus de 50 Mo) : 413, aucun fichier orphelin', async () => {
    const huge = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(50 * MB + 1024, 0x20)]);
    const res = await postDocument(tokenA, { fields: validFields(), files: { pdf: pdf(huge, 'enorme.pdf') } });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
    expect(await storedFiles()).toHaveLength(0);
  });

  test('date invalide : 400 (jour inexistant, date trop ancienne, date trop lointaine)', async () => {
    const jourInexistant = await postDocument(tokenA, { fields: validFields({ date: '2025-02-30' }), files: { pdf: pdf() } });
    const tropAncienne = await postDocument(tokenA, { fields: validFields({ date: '1979-12-31' }), files: { pdf: pdf() } });
    const lointaine = await postDocument(tokenA, {
      fields: validFields({ date: `${new Date().getUTCFullYear() + 2}-01-01` }),
      files: { pdf: pdf() },
    });

    for (const res of [jourInexistant, tropAncienne, lointaine]) {
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'date' })]);
    }
    expect(await storedFiles()).toHaveLength(0);
  });

  test('échec de la base de données pendant la création : 500 et aucun fichier orphelin', async () => {
    // Panne réelle, limitée à l'insertion d'un document : un trigger de test, retiré à la fin du test.
    await pool.query(`CREATE OR REPLACE FUNCTION test_fail_insert() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'panne simulée'; END $$ LANGUAGE plpgsql`);
    await pool.query('CREATE TRIGGER test_fail_insert BEFORE INSERT ON documents FOR EACH ROW EXECUTE FUNCTION test_fail_insert()');
    try {
      const res = await postDocument(tokenA, {
        fields: validFields(),
        files: {
          pdf: pdf(),
          ppt: { buffer: PPTX, filename: 'diapos.pptx' },
          image: { buffer: PNG, filename: 'c.png' },
        },
      });

      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL_ERROR');
      expect(res.body.error.message).not.toMatch(/panne/);
      expect(await storedFiles()).toHaveLength(0);
    } finally {
      await pool.query('DROP TRIGGER IF EXISTS test_fail_insert ON documents');
      await pool.query('DROP FUNCTION IF EXISTS test_fail_insert()');
    }
  });

  test('PowerPoint dont l’extension ne correspond pas au contenu : 415', async () => {
    const res = await postDocument(tokenA, {
      fields: validFields(),
      files: { pdf: pdf(), ppt: { buffer: PPTX, filename: 'diapos.ppt' } },
    });
    expect(res.status).toBe(415);
    expect(await storedFiles()).toHaveLength(0);
  });

  test('image qui n’est pas une image (SVG renommée en PNG) : 415', async () => {
    const res = await postDocument(tokenA, {
      fields: validFields(),
      files: { pdf: pdf(), image: { buffer: Buffer.from('<svg></svg>'), filename: 'logo.png' } },
    });
    expect(res.status).toBe(415);
    expect(await storedFiles()).toHaveLength(0);
  });

  test('champ de fichier inattendu : 400', async () => {
    const res = await postDocument(tokenA, {
      fields: validFields(),
      files: { pdf: pdf(), video: { buffer: Buffer.from('x'), filename: 'film.mp4' } },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UNEXPECTED_FILE');
    expect(await storedFiles()).toHaveLength(0);
  });

  test('admin avec mot de passe temporaire non changé : 403 PASSWORD_CHANGE_REQUIRED, rien n’est écrit', async () => {
    await createUser({ email: 'nouveau@exemple.cm', mustChangePassword: true });
    const token = await tokenFor(app, 'nouveau@exemple.cm');

    const res = await postDocument(token, { fields: validFields(), files: { pdf: pdf() } });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');
    expect(await storedFiles()).toHaveLength(0);
  });

  test('sans authentification : 401, rien n’est écrit', async () => {
    const res = await request(app).post('/api/documents').field('title', 'x').attach('pdf', validPdf, 'x.pdf');
    expect(res.status).toBe(401);
    expect(await storedFiles()).toHaveLength(0);
  });
});

describe('ordre des contrôles sur l’upload', () => {
  test('modification sans token : 401, aucun fichier écrit (authentification avant multer)', async () => {
    const doc = await createDocument(tokenA);
    const res = await request(app)
      .patch(`/api/documents/${doc.id}`)
      .attach('pdf', validPdf, 'intrus.pdf');

    expect(res.status).toBe(401);
    expect(await storedFiles()).toHaveLength(1);
  });

  test('création avec un token d’un admin non encore à jour : 403, aucun fichier écrit', async () => {
    await createUser({ email: 'neuf@exemple.cm', mustChangePassword: true });
    const token = await tokenFor(app, 'neuf@exemple.cm');
    const res = await postDocument(token, { fields: validFields(), files: { pdf: pdf() } });
    expect(res.status).toBe(403);
    expect(await storedFiles()).toHaveLength(0);
  });
});

describe('GET /api/documents/mine', () => {
  test('ne liste que les documents de l’utilisateur connecté, paginés', async () => {
    await createDocument(tokenA, { fields: { title: 'Doc de Awa 1' } });
    await createDocument(tokenA, { fields: { title: 'Doc de Awa 2' } });
    await createDocument(tokenB, { fields: { title: 'Doc de Ali' } });

    const res = await request(app).get('/api/documents/mine?limit=1').set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.pagination).toEqual({ page: 1, limit: 1, total: 2, totalPages: 2 });
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].title).toMatch(/Doc de Awa/);
  });

  test('limite au-delà de 50 : 400', async () => {
    const res = await request(app).get('/api/documents/mine?limit=500').set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/documents/:id : permissions et modifications', () => {
  test('un admin ne modifie pas le document d’un autre admin : 403, aucun fichier ajouté', async () => {
    const doc = await createDocument(tokenA);
    const res = await request(app)
      .patch(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .field('title', 'Détourné')
      .attach('pdf', validPdf, 'autre.pdf');

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(await storedFiles()).toHaveLength(1);
  });

  test('le super admin modifie le document d’un autre admin : 200', async () => {
    const doc = await createDocument(tokenA);
    const res = await request(app)
      .patch(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${tokenSuper}`)
      .field('title', 'Titre corrigé');

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Titre corrigé');
  });

  test('remplacement du PDF : l’ancien fichier disparaît du disque, le nouveau est présent', async () => {
    const doc = await createDocument(tokenA);
    const before = await pathsOf(doc.id);
    const oldFile = storedPath('pdf', before.pdf_path);
    expect(await fileExists(oldFile)).toBe(true);

    const res = await request(app)
      .patch(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('pdf', fixture('refs-replace-5.pdf'), 'version2.pdf');

    expect(res.status).toBe(200);
    expect(res.body.pdf.name).toBe('version2.pdf');
    expect(res.body).toHaveProperty('referencesReset');
    expect(await fileExists(oldFile)).toBe(false);

    const after = await pathsOf(doc.id);
    expect(await fileExists(storedPath('pdf', after.pdf_path))).toBe(true);
  });

  test('retrait du PowerPoint : fichier supprimé, ppt à null dans la réponse', async () => {
    const doc = await createDocument(tokenA, { files: { ppt: { buffer: PPT, filename: 'vieux.ppt' } } });
    const before = await pathsOf(doc.id);
    const pptFile = storedPath('ppt', before.ppt_path);

    const res = await request(app)
      .patch(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .field('removePpt', 'true');

    expect(res.status).toBe(200);
    expect(res.body.ppt).toBeNull();
    expect(await fileExists(pptFile)).toBe(false);
  });

  test('retirer et remplacer le PowerPoint dans la même requête : 400', async () => {
    const doc = await createDocument(tokenA);
    const res = await request(app)
      .patch(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .field('removePpt', 'true')
      .attach('ppt', PPTX, 'nouveau.pptx');

    expect(res.status).toBe(400);
    expect(await storedFiles()).toHaveLength(1);
  });

  test('modification sans aucun champ : 400', async () => {
    const doc = await createDocument(tokenA);
    const res = await request(app).patch(`/api/documents/${doc.id}`).set('Authorization', `Bearer ${tokenA}`);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Aucune modification fournie.');
  });

  test('description vidée : enregistrée à null', async () => {
    const doc = await createDocument(tokenA, { fields: { description: 'Un texte' } });
    const res = await request(app)
      .patch(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .field('description', '   ');
    expect(res.status).toBe(200);
    expect(res.body.description).toBeNull();
  });

  test('document inconnu : 404', async () => {
    const res = await request(app).patch('/api/documents/99999').set('Authorization', `Bearer ${tokenA}`).field('title', 'x');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('DOCUMENT_NOT_FOUND');
  });
});

describe('DELETE /api/documents/:id', () => {
  test('suppression : 204, les fichiers disparaissent du disque', async () => {
    const doc = await createDocument(tokenA, { files: { image: { buffer: PNG, filename: 'c.png' } } });
    expect(await storedFiles()).toHaveLength(2);

    const res = await request(app).delete(`/api/documents/${doc.id}`).set('Authorization', `Bearer ${tokenA}`);

    expect(res.status).toBe(204);
    expect(await storedFiles()).toHaveLength(0);
  });

  test('un admin ne supprime pas le document d’un autre : 403, fichiers conservés', async () => {
    const doc = await createDocument(tokenA);
    const res = await request(app).delete(`/api/documents/${doc.id}`).set('Authorization', `Bearer ${tokenB}`);

    expect(res.status).toBe(403);
    expect(await storedFiles()).toHaveLength(1);
  });
});

describe('suppression d’un admin', () => {
  test('ses documents restent publiés, uploaded_by passe à NULL', async () => {
    const doc = await createDocument(tokenA);
    const awa = (await pool.query("SELECT id FROM users WHERE email = 'awa@exemple.cm'")).rows[0];

    const del = await request(app).delete(`/api/users/${awa.id}`).set('Authorization', `Bearer ${tokenSuper}`);
    expect(del.status).toBe(204);

    const { rows } = await pool.query('SELECT uploaded_by FROM documents WHERE id = $1', [doc.id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].uploaded_by).toBeNull();

    const patched = await request(app)
      .patch(`/api/documents/${doc.id}`)
      .set('Authorization', `Bearer ${tokenSuper}`)
      .field('title', 'Après suppression de l’auteur');
    expect(patched.status).toBe(200);
    expect(patched.body.uploadedBy).toBeNull();
  });
});
