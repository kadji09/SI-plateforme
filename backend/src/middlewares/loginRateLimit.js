const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');

const WINDOW_MS = 15 * 60 * 1000;

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

function onLimitReached(req, res) {
  res.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.',
    },
  });
}

// Deux limites, qui ne comptent que les échecs de connexion :
// - par couple IP + email : bloque l'attaque ciblée sur un compte, sans bloquer le même compte depuis une autre IP ;
// - par IP, tous emails confondus : freine l'essai de nombreux comptes depuis une même source.
// Les limiteurs sont créés à chaque appel : chaque application a ses propres compteurs.
function createLoginRateLimiters({ perAccount, perIp }) {
  const common = {
    windowMs: WINDOW_MS,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: onLimitReached,
  };

  const perAccountAndIp = rateLimit({
    ...common,
    limit: perAccount,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${normalizeEmail(req.body && req.body.email)}`,
  });

  const perIpOnly = rateLimit({
    ...common,
    limit: perIp,
    keyGenerator: (req) => ipKeyGenerator(req.ip),
  });

  return [perIpOnly, perAccountAndIp];
}

// 2e étape du super admin : seuls les échecs de numéro comptent, par IP (le jeton n'est obtenu qu'avec le bon mot de passe).
function createPhoneRateLimiter({ perAccount }) {
  return rateLimit({
    windowMs: WINDOW_MS,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: onLimitReached,
    limit: perAccount,
    keyGenerator: (req) => `phone|${ipKeyGenerator(req.ip)}`,
  });
}

module.exports = { createLoginRateLimiters, createPhoneRateLimiter };
