const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { config } = require('./config/env');
const { createApiRouter } = require('./routes');
const requestLogger = require('./middlewares/requestLogger');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

// trustProxy : faux en production directe ; mis à true seulement dans les tests (X-Forwarded-For).
function createApp({ trustProxy = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  // CORS : uniquement l'origine du frontend. Authorization est autorisé.
  app.use(cors({
    origin: config.frontendUrl,
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['Content-Disposition', 'Content-Length', 'Content-Range', 'Accept-Ranges'],
  }));
  app.use(requestLogger);

  // 100 Ko partout, sauf la relecture des références (liste jusqu'à 200 entrées) : 1 Mo, cette seule route.
  const jsonDefault = express.json({ limit: '100kb' });
  const jsonReferences = express.json({ limit: '1mb' });
  const isReferencesReplace = (req) =>
    req.method === 'PUT' && /^\/api\/documents\/\d+\/references\/?$/.test(req.path);
  app.use((req, res, next) => (isReferencesReplace(req) ? jsonReferences : jsonDefault)(req, res, next));

  app.use('/api', createApiRouter());

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
