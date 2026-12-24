const authService = require('../services/auth.service');
const userService = require('../services/user.service');

async function login(req, res) {
  const result = await authService.login(req.body);
  res.json(result);
}

async function verifyPhone(req, res) {
  const result = await authService.verifyPhone(req.body);
  res.json(result);
}

async function updateMe(req, res) {
  const user = await userService.updateOwnProfile(req.user.id, req.body);
  res.json(user);
}

function me(req, res) {
  res.json(req.user);
}

async function changePassword(req, res) {
  const user = await authService.changePassword(req.user.id, req.body);
  res.json(user);
}

module.exports = { login, verifyPhone, me, updateMe, changePassword };
