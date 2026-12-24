const { config } = require('../config/env');

function requestLogger(req, res, next) {
  // Pas de journal pendant les tests, pour garder une sortie lisible.
  if (config.env === 'test') return next();

  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const route = req.originalUrl.split('?')[0];
    console.log(`${req.method} ${route} ${res.statusCode} ${durationMs.toFixed(1)} ms`);
  });
  next();
}

module.exports = requestLogger;
