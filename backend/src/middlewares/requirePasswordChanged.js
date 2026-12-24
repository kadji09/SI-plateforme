const { AppError } = require('../utils/AppError');

function requirePasswordChanged(req, res, next) {
  if (req.user && req.user.mustChangePassword) {
    return next(
      new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Vous devez changer votre mot de passe avant de continuer.')
    );
  }
  return next();
}

module.exports = { requirePasswordChanged };
