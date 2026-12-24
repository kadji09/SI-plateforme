const { AppError } = require('../utils/AppError');

function notFound(req, res) {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Route introuvable.' },
  });
}

// Express reconnaît un gestionnaire d'erreurs à ses 4 paramètres : next doit rester.
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    const body = { code: err.code, message: err.message };
    if (err.details) body.details = err.details;
    return res.status(err.status).json({ error: body });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { code: 'INVALID_JSON', message: "Le corps de la requête n'est pas un JSON valide." },
    });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'Le corps de la requête est trop volumineux.' },
    });
  }

  if (res.headersSent) return next(err);

  console.error(`[erreur] ${req.method} ${req.originalUrl.split('?')[0]}`, err.stack || err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur.' },
  });
}

module.exports = { notFound, errorHandler };
