const { buildConfig } = require('../src/config/env');

const base = { DATABASE_URL: 'postgres://a@b/c', JWT_SECRET: 'secret' };

describe('configuration des limites de connexion et de la lecture des références', () => {
  test('valeurs par défaut : 5 échecs par compte+IP, 30 par IP, 6 pages analysées', () => {
    const config = buildConfig(base);
    expect(config.loginRateLimit).toEqual({ perAccount: 5, perIp: 30 });
    expect(config.references.scanPages).toBe(6);
  });

  test('les seuils se règlent depuis le .env', () => {
    const config = buildConfig({ ...base, LOGIN_MAX_FAILS_PER_ACCOUNT: '3', LOGIN_MAX_FAILS_PER_IP: '50' });
    expect(config.loginRateLimit).toEqual({ perAccount: 3, perIp: 50 });
  });

  test('une valeur invalide empêche le démarrage avec un message clair', () => {
    expect(() => buildConfig({ ...base, LOGIN_MAX_FAILS_PER_IP: '0' })).toThrow(/LOGIN_MAX_FAILS_PER_IP/);
  });
});
