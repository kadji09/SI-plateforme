const referenceService = require('../services/references/reference.service');
const { parseId } = require('../utils/parseId');

async function list(req, res) {
  const result = await referenceService.getReferences(parseId(req.params.id));
  res.json(result);
}

async function replace(req, res) {
  const result = await referenceService.replaceManualReferences(parseId(req.params.id), req.body, req.user);
  res.json(result);
}

async function extract(req, res) {
  const result = await referenceService.requestExtraction(parseId(req.params.id), req.user);
  res.status(202).json(result);
}

async function remove(req, res) {
  await referenceService.deleteReference(parseId(req.params.id), parseId(req.params.refId), req.user);
  res.status(204).end();
}

module.exports = { list, replace, extract, remove };
