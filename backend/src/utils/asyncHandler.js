// Express 4 ne transmet pas les erreurs des fonctions async au middleware d'erreurs.
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = { asyncHandler };
