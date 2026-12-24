const { AppError } = require('../utils/AppError');

function toDetails(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || '(racine)',
    message: issue.message,
  }));
}

// Valide des données dans un service (quand la validation dépend d'autres contrôles).
function parseWith(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Données invalides.', toDetails(result.error.issues));
  }
  return result.data;
}

module.exports = { parseWith, toDetails };
