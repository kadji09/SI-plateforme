const bcrypt = require('bcrypt');

const BCRYPT_ROUNDS = 12;

function hashPassword(plainText) {
  return bcrypt.hash(plainText, BCRYPT_ROUNDS);
}

function verifyPassword(plainText, hash) {
  return bcrypt.compare(plainText, hash);
}

module.exports = { hashPassword, verifyPassword, BCRYPT_ROUNDS };
