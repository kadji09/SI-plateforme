const crypto = require('crypto');

// Alphabet sans caractères ambigus (0/O, 1/l/I).
const LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const ALPHABET = LETTERS + DIGITS;

const pick = (chars) => chars[crypto.randomInt(chars.length)];

// Produit un mot de passe qui respecte la règle du cahier : au moins une lettre et un chiffre.
function generateTemporaryPassword(length = 12) {
  const chars = [pick(LETTERS), pick(DIGITS)];
  while (chars.length < length) chars.push(pick(ALPHABET));

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

module.exports = { generateTemporaryPassword };
