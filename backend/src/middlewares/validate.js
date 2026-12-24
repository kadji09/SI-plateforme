const { AppError } = require('../utils/AppError');

// Valide req.body, req.query ou req.params avec un schéma zod et remplace la source par la valeur normalisée.
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError(400, 'VALIDATION_ERROR', 'Données invalides.', details));
    }
    req[source] = result.data;
    return next();
  };
}

module.exports = { validate };
