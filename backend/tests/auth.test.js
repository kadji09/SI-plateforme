const { createApp } = require('../src/app');
const { resetDatabase, closePool, pool } = require('./helpers/db');
const { createUser, TEST_PASSWORD } = require('./helpers/fixtures');
const { loginAs, tokenFor } = require('./helpers/api');
const request = require('supertest');

// Simule une source IP différente (requiert trustProxy dans l'application de test).
const loginFrom = (app, ip, email, password = TEST_PASSWORD) =>
  request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email, password });

let app;

beforeEach(async () => {
  await resetDatabase();
  app = createApp({ trustProxy: true }); // nouvelle application à chaque test : compteurs remis à zéro ; X-Forwarded-For pris en compte
});

afterAll(closePool);

describe('POST /api/auth/login', () => {
  test('connexion réussie : token, utilisateur sans password_hash, last_login_at mis à jour', async () => {
    await createUser({ email: 'awa@exemple.cm', fullName: 'Awa Ngono' });

    const res = await loginAs(app, 'awa@exemple.cm');

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({ email: 'awa@exemple.cm', fullName: 'Awa Ngono', role: 'admin' });
    expect(res.body.user).not.toHaveProperty('password_hash');
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const { rows } = await pool.query('SELECT last_login_at FROM users WHERE email = $1', ['awa@exemple.cm']);
    expect(rows[0].last_login_at).not.toBeNull();
  });

  test('email saisi en majuscules : connexion acceptée (email normalisé)', async () => {
    await createUser({ email: 'awa@exemple.cm' });
    const res = await loginAs(app, 'AWA@exemple.cm');
    expect(res.status).toBe(200);
  });

  test('mauvais mot de passe : 401 avec un message identique à celui d’un email inconnu', async () => {
    await createUser({ email: 'awa@exemple.cm' });

    const wrongPassword = await loginAs(app, 'awa@exemple.cm', 'Mauvais1234');
    const unknownEmail = await loginAs(app, 'inconnu@exemple.cm', 'Mauvais1234');

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  test('compte désactivé : 401 avec le même message que les autres échecs', async () => {
    await createUser({ email: 'inactif@exemple.cm', isActive: false });

    const res = await loginAs(app, 'inactif@exemple.cm');

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Email ou mot de passe incorrect.');
  });

  test('rate limit : 5 échecs puis 429, même avec le bon mot de passe', async () => {
    await createUser({ email: 'awa@exemple.cm' });

    for (let i = 0; i < 5; i += 1) {
      const res = await loginAs(app, 'awa@exemple.cm', 'Mauvais1234');
      expect(res.status).toBe(401);
    }

    const blocked = await loginAs(app, 'awa@exemple.cm', TEST_PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  test('rate limit : les connexions réussies ne sont pas comptées', async () => {
    await createUser({ email: 'awa@exemple.cm' });

    for (let i = 0; i < 6; i += 1) {
      const res = await loginAs(app, 'awa@exemple.cm', TEST_PASSWORD);
      expect(res.status).toBe(200);
    }
  });

  test('limite IP + email : un étudiant bloqué sur une IP peut se connecter depuis une autre IP', async () => {
    await createUser({ email: 'awa@exemple.cm' });

    for (let i = 0; i < 5; i += 1) {
      await loginFrom(app, '10.0.0.1', 'awa@exemple.cm', 'Mauvais1234');
    }
    const bloque = await loginFrom(app, '10.0.0.1', 'awa@exemple.cm', TEST_PASSWORD);
    expect(bloque.status).toBe(429);

    const autreIp = await loginFrom(app, '10.0.0.2', 'awa@exemple.cm', TEST_PASSWORD);
    expect(autreIp.status).toBe(200);
  });

  test('limite par IP : 30 échecs depuis une IP bloquent cette IP, pas les autres', async () => {
    for (let i = 0; i < 30; i += 1) {
      const res = await loginFrom(app, '10.0.1.1', `inconnu${i}@exemple.cm`);
      expect(res.status).toBe(401);
    }

    const bloquee = await loginFrom(app, '10.0.1.1', 'encore@exemple.cm');
    expect(bloquee.status).toBe(429);
    expect(bloquee.body.error.code).toBe('RATE_LIMITED');

    await createUser({ email: 'awa@exemple.cm' });
    const autreIp = await loginFrom(app, '10.0.1.2', 'awa@exemple.cm', TEST_PASSWORD);
    expect(autreIp.status).toBe(200);
  });

  test('les échecs sur un email n’empêchent pas la connexion à un autre email depuis la même IP', async () => {
    await createUser({ email: 'awa@exemple.cm' });
    await createUser({ email: 'ali@exemple.cm' });

    for (let i = 0; i < 5; i += 1) {
      await loginFrom(app, '10.0.2.1', 'awa@exemple.cm', 'Mauvais1234');
    }

    const autreCompte = await loginFrom(app, '10.0.2.1', 'ali@exemple.cm', TEST_PASSWORD);
    expect(autreCompte.status).toBe(200);
  });

  test('email mal formé : 400 VALIDATION_ERROR avec le détail du champ', async () => {
    const res = await loginAs(app, 'pas-un-email');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([
      expect.objectContaining({ field: 'email' }),
    ]);
  });
});

describe('GET /api/auth/me', () => {
  test('sans en-tête Authorization : 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('token mal signé : 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer n-importe-quoi');
    expect(res.status).toBe(401);
  });

  test('token valide : renvoie l’utilisateur sans password_hash', async () => {
    await createUser({ email: 'awa@exemple.cm', fullName: 'Awa Ngono' });
    const token = await tokenFor(app, 'awa@exemple.cm');

    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: 'awa@exemple.cm', fullName: 'Awa Ngono', role: 'admin', isActive: true });
    expect(JSON.stringify(res.body)).not.toContain('password');
  });
});

describe('must_change_password', () => {
  test('bloque les routes protégées (403 PASSWORD_CHANGE_REQUIRED), /me reste accessible', async () => {
    await createUser({ email: 'awa@exemple.cm', mustChangePassword: true, role: 'super_admin' });
    const token = await tokenFor(app, 'awa@exemple.cm');

    const blocked = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.mustChangePassword).toBe(true);
  });

  test('change-password : mauvais mot de passe actuel → 400 WRONG_PASSWORD', async () => {
    await createUser({ email: 'awa@exemple.cm', mustChangePassword: true });
    const token = await tokenFor(app, 'awa@exemple.cm');

    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Faux12345', newPassword: 'Nouveau123' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('WRONG_PASSWORD');
  });

  test('change-password : nouveau mot de passe trop faible → 400 VALIDATION_ERROR', async () => {
    await createUser({ email: 'awa@exemple.cm', mustChangePassword: true });
    const token = await tokenFor(app, 'awa@exemple.cm');

    const sansChiffre = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'SansChiffre' });
    const tropCourt = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'a1' });

    expect(sansChiffre.status).toBe(400);
    expect(sansChiffre.body.error.code).toBe('VALIDATION_ERROR');
    expect(tropCourt.status).toBe(400);
    expect(tropCourt.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('change-password valide : must_change_password passe à false et les routes s’ouvrent', async () => {
    await createUser({ email: 'awa@exemple.cm', mustChangePassword: true, role: 'super_admin' });
    const token = await tokenFor(app, 'awa@exemple.cm');

    const change = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'Nouveau123' });
    expect(change.status).toBe(200);
    expect(change.body.mustChangePassword).toBe(false);

    const list = await request(app).get('/api/users').set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);

    const relogin = await loginAs(app, 'awa@exemple.cm', 'Nouveau123');
    expect(relogin.status).toBe(200);
  });
});

describe('super admin : vérification du numéro de téléphone', () => {
  const verify = (challengeToken, phone) =>
    request(app).post('/api/auth/verify-phone').send({ challengeToken, phone });

  beforeEach(async () => {
    await createUser({ email: 'prof@exemple.cm', role: 'super_admin' });
  });

  test('email + mot de passe corrects : aucune session, seulement une étape téléphone', async () => {
    const res = await loginAs(app, 'prof@exemple.cm');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ phoneRequired: true });
    expect(res.body.challengeToken).toEqual(expect.any(String));
    expect(res.body.token).toBeUndefined();
    expect(res.body.user).toBeUndefined();
  });

  test('le jeton d’étape n’ouvre aucune session', async () => {
    const { body } = await loginAs(app, 'prof@exemple.cm');
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.challengeToken}`);
    expect(me.status).toBe(401);
  });

  test('bon numéro (format libre) : session ouverte', async () => {
    const { body } = await loginAs(app, 'prof@exemple.cm');
    const res = await verify(body.challengeToken, '+237600000001');
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'prof@exemple.cm', role: 'super_admin' });
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`);
    expect(me.status).toBe(200);
  });

  test('mauvais numéro : 401 INVALID_PHONE, pas de session', async () => {
    const { body } = await loginAs(app, 'prof@exemple.cm');
    const res = await verify(body.challengeToken, '+237 6 99 99 99 99');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_PHONE');
    expect(res.body.token).toBeUndefined();
  });

  test('jeton de session utilisé comme jeton d’étape, ou jeton invalide : 401', async () => {
    await createUser({ email: 'awa@exemple.cm' });
    const session = await tokenFor(app, 'awa@exemple.cm');
    expect((await verify(session, '+237600000001')).status).toBe(401);
    expect((await verify('n-importe-quoi', '+237600000001')).status).toBe(401);
  });

  test('mauvais mot de passe : refus dès la 1re étape', async () => {
    const res = await loginAs(app, 'prof@exemple.cm', 'Mauvais1234');
    expect(res.status).toBe(401);
    expect(res.body.challengeToken).toBeUndefined();
  });

  test('super admin sans numéro enregistré : connexion refusée explicitement', async () => {
    await pool.query("UPDATE users SET phone = NULL WHERE role = 'super_admin'");
    const res = await loginAs(app, 'prof@exemple.cm');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PHONE_NOT_CONFIGURED');
  });

  test('essais de numéro limités : 429 après 5 échecs', async () => {
    const { body } = await loginAs(app, 'prof@exemple.cm');
    for (let i = 0; i < 5; i += 1) {
      expect((await verify(body.challengeToken, '+237 6 99 99 99 99')).status).toBe(401);
    }
    expect((await verify(body.challengeToken, '+237 6 99 99 99 99')).status).toBe(429);
  });

  test('un admin ordinaire se connecte sans étape téléphone', async () => {
    await createUser({ email: 'awa@exemple.cm' });
    const res = await loginAs(app, 'awa@exemple.cm');
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.phoneRequired).toBeUndefined();
  });
});

describe('PATCH /api/auth/me : chacun modifie ses propres données', () => {
  const patch = (token, body) => request(app).patch('/api/auth/me').set('Authorization', `Bearer ${token}`).send(body);

  test('admin : nom, email et téléphone mis à jour', async () => {
    await createUser({ email: 'awa@exemple.cm', fullName: 'Awa Ngono' });
    const token = await tokenFor(app, 'awa@exemple.cm');
    const res = await patch(token, { fullName: 'Awa N. Ngono', email: 'Awa.Ngono@Exemple.cm', phone: '+237 6 12 34 56 78' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ fullName: 'Awa N. Ngono', email: 'awa.ngono@exemple.cm', phone: '+237 6 12 34 56 78', role: 'admin' });
    expect((await loginAs(app, 'awa.ngono@exemple.cm')).status).toBe(200);
  });

  test('super admin : peut modifier ses données, y compris son téléphone', async () => {
    await createUser({ email: 'prof@exemple.cm', role: 'super_admin' });
    const token = await tokenFor(app, 'prof@exemple.cm');
    const res = await patch(token, { fullName: 'Pr Kadji', phone: '+237 6 77 77 77 77' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ fullName: 'Pr Kadji', phone: '+237 6 77 77 77 77', role: 'super_admin' });
    const { body } = await loginAs(app, 'prof@exemple.cm');
    const ok = await request(app).post('/api/auth/verify-phone').send({ challengeToken: body.challengeToken, phone: '+237677777777' });
    expect(ok.status).toBe(200);
  });

  test('ne touche ni au rôle ni à l’état du compte', async () => {
    await createUser({ email: 'awa@exemple.cm' });
    const token = await tokenFor(app, 'awa@exemple.cm');
    const res = await patch(token, { fullName: 'Awa', role: 'super_admin', isActive: false });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ role: 'admin', isActive: true });
  });

  test('email déjà utilisé : 409 ; corps vide ou téléphone invalide : 400 ; sans token : 401', async () => {
    await createUser({ email: 'awa@exemple.cm' });
    await createUser({ email: 'ali@exemple.cm' });
    const token = await tokenFor(app, 'awa@exemple.cm');
    expect((await patch(token, { email: 'ali@exemple.cm' })).status).toBe(409);
    expect((await patch(token, {})).status).toBe(400);
    expect((await patch(token, { phone: 'abc' })).status).toBe(400);
    expect((await request(app).patch('/api/auth/me').send({ fullName: 'X' })).status).toBe(401);
  });
});
