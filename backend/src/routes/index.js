const { Router } = require('express');
const healthRoutes = require('./health.routes');
const usersRoutes = require('./users.routes');
const documentsRoutes = require('./documents.routes');
const { createAuthRouter } = require('./auth.routes');
const statsRoutes = require('./stats.routes');

function createApiRouter() {
  const router = Router();

  router.use('/health', healthRoutes);
  router.use('/auth', createAuthRouter());
  router.use('/users', usersRoutes);
  router.use('/documents', documentsRoutes);
  router.use('/stats', statsRoutes);

  return router;
}

module.exports = { createApiRouter };
