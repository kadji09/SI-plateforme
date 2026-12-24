const catalogService = require('../services/catalog.service');
const { parseId } = require('../utils/parseId');

async function list(req, res) {
  res.json(await catalogService.listDocuments(req.query));
}

async function years(req, res) {
  res.json(await catalogService.listYears());
}

async function detail(req, res) {
  res.json(await catalogService.getDocument(parseId(req.params.id)));
}

// PDF : affiché dans le navigateur, ou téléchargé avec ?download=1.
async function pdf(req, res) {
  const file = await catalogService.getFile(parseId(req.params.id), 'pdf');
  if (req.query.download === '1') return res.download(file.path, file.name);
  return res.sendFile(file.path);
}

async function ppt(req, res) {
  const file = await catalogService.getFile(parseId(req.params.id), 'ppt');
  return res.download(file.path, file.name);
}

async function image(req, res) {
  const file = await catalogService.getFile(parseId(req.params.id), 'image');
  return res.sendFile(file.path);
}

module.exports = { list, years, detail, pdf, ppt, image };
