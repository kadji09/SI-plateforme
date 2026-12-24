const { Router } = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/authenticate');
const { validate } = require('../middlewares/validate');
const { config } = require('../config/env');
const { createLoginRateLimiters, createPhoneRateLimiter } = require('../middlewares/loginRateLimit');
const { requirePasswordChanged } = require('../middlewares/requirePasswordChanged');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  loginSchema,
  changePasswordSchema,
  verifyPhoneSchema,
  updateProfileSchema,
} = require('../validators/auth.validator');

// Fabrique : chaque application a ses propres limiteurs (et donc ses propres compteurs).
function createAuthRouter() {
  const router = Router();

  router.post(
    '/login',
    ...createLoginRateLimiters(config.loginRateLimit),
    validate(loginSchema),
    asyncHandler(authController.login)
  );

  // 2e étape de connexion du super admin : numéro de téléphone.
  router.post(
    '/verify-phone',
    createPhoneRateLimiter(config.loginRateLimit),
    validate(verifyPhoneSchema),
    asyncHandler(authController.verifyPhone)
  );

  // Ces deux routes restent accessibles avant le changement de mot de passe : pas de requirePasswordChanged ici.
  router.get('/me', authenticate, authController.me);
  // Tout compte (admin ou super admin) modifie ses propres données.
  router.patch(
    '/me',
    authenticate,
    requirePasswordChanged,
    validate(updateProfileSchema),
    asyncHandler(authController.updateMe)
  );
  router.post(
    '/change-password',
    authenticate,
    validate(changePasswordSchema),
    asyncHandler(authController.changePassword)
  );

  return router;
}

module.exports = { createAuthRouter };
