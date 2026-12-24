const jwt = require('jsonwebtoken');
const { config } = require('../config/env');
const { AppError } = require('../utils/AppError');
const { findUserRowById, toPublicUser } = require('../services/user.service');

const INVALID_SESSION = 'Session invalide ou expirée. Reconnectez-vous.';

// Vérifie le JWT puis relit l'utilisateur en base : un compte désactivé ou supprimé perd l'accès immédiatement.
async function authenticate(req, res, next) {
  try {
    const [scheme, token] = (req.get('authorization') || '').split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentification requise.');
    }

    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
    } catch {
      throw new AppError(401, 'UNAUTHORIZED', INVALID_SESSION);
    }

    // Un jeton d'étape (ex. vérification du téléphone) n'ouvre jamais de session.
    if (payload.purpose) {
      throw new AppError(401, 'UNAUTHORIZED', INVALID_SESSION);
    }

    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new AppError(401, 'UNAUTHORIZED', INVALID_SESSION);
    }

    const row = await findUserRowById(userId);
    if (!row || !row.is_active) {
      throw new AppError(401, 'UNAUTHORIZED', 'Compte désactivé ou supprimé. Reconnectez-vous.');
    }

    req.user = toPublicUser(row);
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { authenticate };
