const catalogService = require('../services/catalog.service');

async function stats(req, res) {
  res.json(await catalogService.getStats());
}

module.exports = { stats };
