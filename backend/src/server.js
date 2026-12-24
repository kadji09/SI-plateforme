const { config } = require('./config/env');
const { createApp } = require('./app');
const pool = require('./db/pool');
const { ensureUploadDirs } = require('./utils/ensureUploadDirs');
const { resumePendingExtractions } = require('./services/references/referenceExtraction.service');

async function start() {
  await ensureUploadDirs(config.uploadDir);

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`API démarrée sur le port ${config.port} (${config.env})`);
  });

  server.on('error', (err) => {
    const reason = err.code === 'EADDRINUSE' ? `le port ${config.port} est déjà utilisé` : err.message;
    console.error(`Échec du démarrage : ${reason}.`);
    process.exit(1);
  });

  // Relance les extractions de références restées en attente (arrêt précédent du serveur).
  resumePendingExtractions()
    .then((count) => {
      if (count > 0) console.log(`${count} extraction(s) de références relancée(s).`);
    })
    .catch((err) => console.error(`Relance des extractions impossible (${err.message}).`));

  const shutdown = () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Échec du démarrage :', err.message);
  process.exit(1);
});
