const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();

describe('socle HTTP', () => {
  test('GET /api/health renvoie le statut ok', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  test('une route inconnue renvoie le format d’erreur commun', async () => {
    const response = await request(app).get('/api/not-a-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route introuvable.' },
    });
  });

  test('un JSON invalide renvoie une erreur 400 sans détail technique', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
    expect(response.body.error.message).toMatch(/JSON valide/);
  });

  test('un corps JSON supérieur à 100 Ko est refusé avec 413', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ value: 'x'.repeat(101 * 1024) }));

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
