const { Router } = require('express');
const usersController = require('../controllers/users.controller');
const { authenticate } = require('../middlewares/authenticate');
const { requirePasswordChanged } = require('../middlewares/requirePasswordChanged');
const { requireRole } = require('../middlewares/requireRole');
const { validate } = require('../middlewares/validate');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
} = require('../validators/users.validator');

const router = Router();

// Toutes les routes de ce fichier : super admin uniquement, mot de passe déjà changé.
router.use(authenticate, requirePasswordChanged, requireRole('super_admin'));

router.get('/', validate(listUsersQuerySchema, 'query'), asyncHandler(usersController.list));
router.post('/', validate(createUserSchema), asyncHandler(usersController.create));
router.patch('/:id', validate(updateUserSchema), asyncHandler(usersController.update));
router.post('/:id/reset-password', asyncHandler(usersController.resetPassword));
router.delete('/:id', asyncHandler(usersController.remove));

module.exports = router;
