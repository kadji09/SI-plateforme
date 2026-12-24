const { Router } = require('express');
const statsController = require('../controllers/stats.controller');
const { asyncHandler } = require('../utils/asyncHandler');

const router = Router();

router.get('/', asyncHandler(statsController.stats));

module.exports = router;
