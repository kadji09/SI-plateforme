const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { config } = require('../config/env');
const { query } = require('../db/query');
const { AppError } = require('../utils/AppError');
const { hashPassword, verifyPassword } = require('./password.service');
const { PUBLIC_COLUMNS, toPublicUser, findUserRowById, findUserRowByEmail } = require('./user.service');

const INVALID_CREDENTIALS = 'Email ou mot de passe incorrect.';
const INVALID_PHONE = 'Numéro de téléphone incorrect.';
const PHONE_CHALLENGE_TTL = '5m';

// Compare deux numéros sans tenir compte des espaces, tirets, points et parenthèses.
const normalizePhone = (value) => String(value ?? '').replace(/[\s\-().]/g, '');

function phonesMatch(given, expected) {
  const a = Buffer.from(normalizePhone(given));
  const b = Buffer.from(normalizePhone(expected));
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

function signSession(userId) {
  return jwt.sign({ sub: String(userId) }, config.jwt.secret, {
    algorithm: 'HS256',
    expiresIn: config.jwt.expiresIn,
  });
}

async function completeLogin(row) {
  const { rows } = await query(
    `UPDATE users SET last_login_at = now() WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [row.id]
  );
  return { token: signSession(row.id), user: toPublicUser(rows[0]) };
}

// Hash factice : permet de comparer un mot de passe même si l'email est inconnu (temps de réponse identique).
let dummyHashPromise;
function getDummyHash() {
  dummyHashPromise ??= hashPassword(crypto.randomBytes(16).toString('hex'));
  return dummyHashPromise;
}

async function login({ email, password }) {
  const row = await findUserRowByEmail(email);
  const hash = row ? row.password_hash : await getDummyHash();
  const passwordOk = await verifyPassword(password, hash);

  // Même message et même code pour : email inconnu, mauvais mot de passe, compte désactivé.
  if (!row || !passwordOk || !row.is_active) {
    throw new AppError(401, 'INVALID_CREDENTIALS', INVALID_CREDENTIALS);
  }

  // Super admin : le mot de passe ne suffit pas. On renvoie un jeton temporaire, utilisable uniquement
  // sur /auth/verify-phone ; la session n'est ouverte qu'après vérification du numéro de téléphone.
  if (row.role === 'super_admin') {
    if (!row.phone) {
      throw new AppError(
        403,
        'PHONE_NOT_CONFIGURED',
        'Aucun numéro de téléphone n’est enregistré pour le super administrateur (variable SUPERADMIN_PHONE).'
      );
    }
    const challengeToken = jwt.sign({ sub: String(row.id), purpose: 'phone' }, config.jwt.secret, {
      algorithm: 'HS256',
      expiresIn: PHONE_CHALLENGE_TTL,
    });
    return { phoneRequired: true, challengeToken };
  }

  return completeLogin(row);
}

async function verifyPhone({ challengeToken, phone }) {
  let payload;
  try {
    payload = jwt.verify(challengeToken, config.jwt.secret, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'INVALID_CHALLENGE', 'Étape de connexion expirée. Reconnectez-vous.');
  }
  if (payload.purpose !== 'phone') {
    throw new AppError(401, 'INVALID_CHALLENGE', 'Étape de connexion expirée. Reconnectez-vous.');
  }

  const row = await findUserRowById(Number(payload.sub));
  if (!row || !row.is_active || row.role !== 'super_admin' || !row.phone) {
    throw new AppError(401, 'INVALID_CHALLENGE', 'Étape de connexion expirée. Reconnectez-vous.');
  }
  if (!phonesMatch(phone, row.phone)) {
    throw new AppError(401, 'INVALID_PHONE', INVALID_PHONE);
  }
  return completeLogin(row);
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const row = await findUserRowById(userId);
  const currentOk = await verifyPassword(currentPassword, row.password_hash);
  if (!currentOk) {
    throw new AppError(400, 'WRONG_PASSWORD', 'Le mot de passe actuel est incorrect.');
  }

  const passwordHash = await hashPassword(newPassword);
  const { rows } = await query(
    `UPDATE users
        SET password_hash = $2, must_change_password = false, updated_at = now()
      WHERE id = $1
      RETURNING ${PUBLIC_COLUMNS}`,
    [userId, passwordHash]
  );
  return toPublicUser(rows[0]);
}

module.exports = { login, verifyPhone, changePassword };
