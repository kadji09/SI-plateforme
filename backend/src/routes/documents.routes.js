const { Router } = require('express');
const documentsController = require('../controllers/documents.controller');
const catalogController = require('../controllers/catalog.controller');
const referencesRoutes = require('./references.routes');
const { authenticate } = require('../middlewares/authenticate');
const { requirePasswordChanged } = require('../middlewares/requirePasswordChanged');
const { requireRole } = require('../middlewares/requireRole');
const { uploadDocumentFiles } = require('../middlewares/upload');
const { rejectOversizedUpload } = require('../middlewares/uploadSizeGuard');
const { validate } = require('../middlewares/validate');
const { asyncHandler } = require('../utils/asyncHandler');
const { listMineQuerySchema } = require('../validators/document.validator');
const { listDocumentsQuerySchema } = require('../validators/catalog.validator');

const router = Router();

// Écriture : authentification, mot de passe à jour, rôle, puis seulement l'upload.
const writer = [authenticate, requirePasswordChanged, requireRole('admin', 'super_admin')];
const uploadWriter = [...writer, rejectOversizedUpload, uploadDocumentFiles];

// Ordre des routes : les chemins fixes (/mine, /years) avant /:id.
router.get('/mine', ...writer, validate(listMineQuerySchema, 'query'), asyncHandler(documentsController.listMine));

// Catalogue public (lecture, sans authentification).
router.get('/years', asyncHandler(catalogController.years));
router.get('/', validate(listDocumentsQuerySchema, 'query'), asyncHandler(catalogController.list));
router.get('/:id', asyncHandler(catalogController.detail));
router.get('/:id/pdf', asyncHandler(catalogController.pdf));
router.get('/:id/ppt', asyncHandler(catalogController.ppt));
router.get('/:id/image', asyncHandler(catalogController.image));

router.post('/', ...uploadWriter, asyncHandler(documentsController.create));
router.patch('/:id', ...uploadWriter, asyncHandler(documentsController.update));
router.delete('/:id', ...writer, asyncHandler(documentsController.remove));

router.use('/:id/references', referencesRoutes);

module.exports = router;
