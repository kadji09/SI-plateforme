const userService = require('../services/user.service');
const { parseId } = require('../utils/parseId');

async function list(req, res) {
  const result = await userService.listAdmins(req.query);
  res.json(result);
}

async function create(req, res) {
  const result = await userService.createAdmin(req.body);
  res.status(201).json(result);
}

async function update(req, res) {
  const user = await userService.updateAdmin(parseId(req.params.id), req.body);
  res.json(user);
}

async function resetPassword(req, res) {
  const result = await userService.resetAdminPassword(parseId(req.params.id));
  res.json(result);
}

async function remove(req, res) {
  await userService.removeAdmin(parseId(req.params.id));
  res.status(204).end();
}

module.exports = { list, create, update, resetPassword, remove };
