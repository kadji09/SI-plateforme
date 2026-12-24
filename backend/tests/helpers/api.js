const request = require('supertest');
const { TEST_PASSWORD, TEST_PHONE } = require('./fixtures');

const loginAs = (app, email, password = TEST_PASSWORD) =>
  request(app).post('/api/auth/login').send({ email, password });

async function tokenFor(app, email, password = TEST_PASSWORD) {
  const res = await loginAs(app, email, password);
  if (res.status !== 200) {
    throw new Error(`Connexion de test impossible pour ${email} (statut ${res.status})`);
  }
  // Super admin : 2e étape (numéro de téléphone).
  if (res.body.phoneRequired) {
    const second = await request(app)
      .post('/api/auth/verify-phone')
      .send({ challengeToken: res.body.challengeToken, phone: TEST_PHONE });
    if (second.status !== 200) {
      throw new Error(`Vérification du téléphone impossible pour ${email} (statut ${second.status})`);
    }
    return second.body.token;
  }
  return res.body.token;
}

module.exports = { loginAs, tokenFor };
