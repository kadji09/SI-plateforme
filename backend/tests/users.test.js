const request = require('supertest');
const { createApp } = require('../src/app');
const { resetDatabase, closePool, pool } = require('./helpers/db');
const { createUser, TEST_PASSWORD } = require('./helpers/fixtures');
const { loginAs, tokenFor } = require('./helpers/api');

let app;
let superToken;
let adminToken;

beforeEach(async () => {
  await resetDatabase();
  app = createApp();
  await createUser({ email: 'prof@exemple.cm', fullName: 'Professeur', role: 'super_admin' });
  await createUser({ email: 'awa@exemple.cm', fullName: 'Awa Ngono' });
  superToken = await tokenFor(app, 'prof@exemple.cm');
  adminToken = await tokenFor(app, 'awa@exemple.cm');
});

afterAll(closePool);

const asSuper = (req) => req.set('Authorization', `Bearer ${superToken}`);
const idOf = async (email) => {
  const { rows } = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  return rows[0].id;
};

describe('accès aux routes /api/users', () => {
  test('sans token : 401', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  test('admin ordinaire : 403 FORBIDDEN', async () => {
    const res = await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

describe('GET /api/users', () => {
  test('liste paginée des admins uniquement (le super admin n’y figure pas)', async () => {
    await createUser({ email: 'ali@exemple.cm', fullName: 'Ali Mbarga' });

    const res = await asSuper(request(app).get('/api/users'));

    expect(res.status).toBe(200);
    expect(res.body.data.map((u) => u.email).sort()).toEqual(['ali@exemple.cm', 'awa@exemple.cm']);
    expect(res.body.data[0]).toHaveProperty('documentCount', 0);
    expect(res.body.pagination).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
    expect(JSON.stringify(res.body)).not.toContain('password');
  });

  test('filtres q et active', async () => {
    await createUser({ email: 'ali@exemple.cm', fullName: 'Ali Mbarga', isActive: false });

    const parNom = await asSuper(request(app).get('/api/users?q=mbarga'));
    expect(parNom.body.data.map((u) => u.email)).toEqual(['ali@exemple.cm']);

    const inactifs = await asSuper(request(app).get('/api/users?active=false'));
    expect(inactifs.body.data.map((u) => u.email)).toEqual(['ali@exemple.cm']);
  });
});

describe('POST /api/users', () => {
  test('sans mot de passe : mot de passe temporaire renvoyé une fois, must_change_password à true', async () => {
    const res = await asSuper(request(app).post('/api/users')).send({
      fullName: 'Ali Mbarga',
      email: 'Ali@exemple.cm',
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'ali@exemple.cm', role: 'admin', mustChangePassword: true });
    expect(res.body.temporaryPassword).toMatch(/^[A-Za-z0-9]{12}$/);
    expect(res.body.user).not.toHaveProperty('password_hash');

    const login = await loginAs(app, 'ali@exemple.cm', res.body.temporaryPassword);
    expect(login.status).toBe(200);
  });

  test('avec mot de passe fourni : pas de mot de passe renvoyé', async () => {
    const res = await asSuper(request(app).post('/api/users')).send({
      fullName: 'Ali Mbarga',
      email: 'ali@exemple.cm',
      password: 'Initial123',
    });

    expect(res.status).toBe(201);
    expect(res.body).not.toHaveProperty('temporaryPassword');
    expect(res.body.user.mustChangePassword).toBe(true);
  });

  test('email déjà utilisé (y compris en majuscules) : 409 EMAIL_TAKEN', async () => {
    const res = await asSuper(request(app).post('/api/users')).send({
      fullName: 'Doublon',
      email: 'AWA@exemple.cm',
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('données invalides : 400 avec le détail des champs', async () => {
    const res = await asSuper(request(app).post('/api/users')).send({
      fullName: '',
      email: 'pas-un-email',
      phone: 'abc',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['fullName', 'email', 'phone']));
  });

  test('aucune règle sur le mot de passe à la création : « a » est accepté, vide refusé', async () => {
    const ok = await asSuper(request(app).post('/api/users')).send({
      fullName: 'Ali Mbarga',
      email: 'ali@exemple.cm',
      phone: '+237 6 11 22 33 44',
      password: 'a',
    });
    expect(ok.status).toBe(201);
    expect(ok.body.user.phone).toBe('+237 6 11 22 33 44');
    expect((await loginAs(app, 'ali@exemple.cm', 'a')).status).toBe(200);

    const empty = await asSuper(request(app).post('/api/users')).send({
      fullName: 'Vide',
      email: 'vide@exemple.cm',
      password: '',
    });
    expect(empty.status).toBe(400);
  });
});

describe('PATCH /api/users/:id et désactivation', () => {
  test('désactivation : le token de l’admin est refusé immédiatement', async () => {
    const awaId = await idOf('awa@exemple.cm');

    const before = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${adminToken}`);
    expect(before.status).toBe(200);

    const patch = await asSuper(request(app).patch(`/api/users/${awaId}`)).send({ isActive: false });
    expect(patch.status).toBe(200);
    expect(patch.body.isActive).toBe(false);

    const after = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${adminToken}`);
    expect(after.status).toBe(401);
  });

  test('réactivation : le compte peut de nouveau se connecter', async () => {
    const awaId = await idOf('awa@exemple.cm');
    await asSuper(request(app).patch(`/api/users/${awaId}`)).send({ isActive: false });
    expect((await loginAs(app, 'awa@exemple.cm')).status).toBe(401);

    await asSuper(request(app).patch(`/api/users/${awaId}`)).send({ isActive: true });
    expect((await loginAs(app, 'awa@exemple.cm')).status).toBe(200);
  });

  test('modifier le nom seul fonctionne ; corps vide refusé', async () => {
    const awaId = await idOf('awa@exemple.cm');

    const ok = await asSuper(request(app).patch(`/api/users/${awaId}`)).send({ fullName: 'Awa N.' });
    expect(ok.status).toBe(200);
    expect(ok.body.fullName).toBe('Awa N.');

    const vide = await asSuper(request(app).patch(`/api/users/${awaId}`)).send({});
    expect(vide.status).toBe(400);
  });

  test('le super admin ne peut pas être désactivé via l’API : 403 SUPER_ADMIN_PROTECTED', async () => {
    const superId = await idOf('prof@exemple.cm');
    const res = await asSuper(request(app).patch(`/api/users/${superId}`)).send({ isActive: false });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SUPER_ADMIN_PROTECTED');
  });

  test('identifiant inconnu : 404 ; identifiant non numérique : 400', async () => {
    const inconnu = await asSuper(request(app).patch('/api/users/9999')).send({ isActive: false });
    expect(inconnu.status).toBe(404);
    expect(inconnu.body.error.code).toBe('USER_NOT_FOUND');

    const invalide = await asSuper(request(app).patch('/api/users/abc')).send({ isActive: false });
    expect(invalide.status).toBe(400);
  });
});

describe('POST /api/users/:id/reset-password', () => {
  test('renvoie un mot de passe temporaire, impose le changement et invalide l’ancien mot de passe', async () => {
    const awaId = await idOf('awa@exemple.cm');

    const res = await asSuper(request(app).post(`/api/users/${awaId}/reset-password`));
    expect(res.status).toBe(200);
    expect(res.body.user.mustChangePassword).toBe(true);
    expect(res.body.temporaryPassword).toBeTruthy();

    expect((await loginAs(app, 'awa@exemple.cm', TEST_PASSWORD)).status).toBe(401);

    // L'ancien token reste signé, mais les routes protégées sont bloquées par must_change_password.
    const blocked = await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');
  });

  test('super admin : refusé (403)', async () => {
    const superId = await idOf('prof@exemple.cm');
    const res = await asSuper(request(app).post(`/api/users/${superId}/reset-password`));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SUPER_ADMIN_PROTECTED');
  });
});

describe('DELETE /api/users/:id', () => {
  test('suppression d’un admin : 204, le compte disparaît et son token est refusé', async () => {
    const awaId = await idOf('awa@exemple.cm');

    const res = await asSuper(request(app).delete(`/api/users/${awaId}`));
    expect(res.status).toBe(204);

    const { rowCount } = await pool.query('SELECT 1 FROM users WHERE id = $1', [awaId]);
    expect(rowCount).toBe(0);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${adminToken}`);
    expect(me.status).toBe(401);
  });

  test('suppression du super admin : 403, le compte reste en place', async () => {
    const superId = await idOf('prof@exemple.cm');

    const res = await asSuper(request(app).delete(`/api/users/${superId}`));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SUPER_ADMIN_PROTECTED');
    const { rowCount } = await pool.query('SELECT 1 FROM users WHERE id = $1', [superId]);
    expect(rowCount).toBe(1);
  });

  test('identifiant inconnu : 404', async () => {
    const res = await asSuper(request(app).delete('/api/users/9999'));
    expect(res.status).toBe(404);
  });
});
