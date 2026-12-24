const pool = require('../../src/db/pool');
const { config } = require('../../src/config/env');

// Garde-fou : on ne vide jamais une base qui ne ressemble pas à une base de test.
function assertTestDatabase() {
  if (config.env !== 'test' || !/test/i.test(config.databaseUrl)) {
    throw new Error('Refus de réinitialiser la base : les tests doivent utiliser la base de test.');
  }
}

async function resetDatabase() {
  assertTestDatabase();
  await pool.query('TRUNCATE users, documents RESTART IDENTITY CASCADE');
}

async function closePool() {
  await pool.end();
}

module.exports = { pool, resetDatabase, closePool };
