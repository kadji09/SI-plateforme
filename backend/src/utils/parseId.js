const { AppError } = require('./AppError');

function parseId(raw) {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw) || Number(raw) <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Identifiant invalide.');
  }
  return Number(raw);
}

module.exports = { parseId };
