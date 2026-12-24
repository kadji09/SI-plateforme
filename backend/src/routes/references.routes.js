const { Router } = require('express');
const referencesController = require('../controllers/references.controller');
const { authenticate } = require('../middlewares/authenticate');
const { requirePasswordChanged } = require('../middlewares/requirePasswordChanged');
const { requireRole } = require('../middlewares/requireRole');
const { validate } = require('../middlewares/validate');
const { asyncHandler } = require('../utils/asyncHandler');
const { replaceReferencesSchema } = require('../validators/reference.validator');

// mergeParams : accès à :id du document parent.
const router = Router({ mergeParams: true });

const writer = [authenticate, requirePasswordChanged, requireRole('admin', 'super_admin')];

// Lecture publique (sans authentification).
router.get('/', asyncHandler(referencesController.list));

router.put('/', ...writer, validate(replaceReferencesSchema), asyncHandler(referencesController.replace));
router.post('/extract', ...writer, asyncHandler(referencesController.extract));
router.delete('/:refId', ...writer, asyncHandler(referencesController.remove));

module.exports = router;
