const { AppError } = require('../utils/AppError');

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Accès refusé.'));
    }
    return next();
  };
}

module.exports = { requireRole };
