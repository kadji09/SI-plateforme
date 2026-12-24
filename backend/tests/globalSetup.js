const { execFileSync } = require('child_process');
const path = require('path');

// Applique les migrations sur la base de test avant la première suite.
module.exports = async () => {
  execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'migrate.js')], {
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'test' },
  });
};
