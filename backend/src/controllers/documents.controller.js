const documentService = require('../services/document.service');
const { parseId } = require('../utils/parseId');

async function listMine(req, res) {
  const result = await documentService.listMine(req.user, req.query);
  res.json(result);
}

async function create(req, res) {
  const document = await documentService.createDocument(req.body, req.files, req.user);
  res.status(201).json(document);
}

async function update(req, res) {
  const document = await documentService.updateDocument(parseId(req.params.id), req.body, req.files, req.user);
  res.json(document);
}

async function remove(req, res) {
  await documentService.deleteDocument(parseId(req.params.id), req.user);
  res.status(204).end();
}

module.exports = { listMine, create, update, remove };
