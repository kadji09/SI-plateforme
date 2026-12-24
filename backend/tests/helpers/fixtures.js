const { pool } = require('./db');
const { hashPassword } = require('../../src/services/password.service');

const TEST_PASSWORD = 'Motdepasse1';
const TEST_PHONE = '+237 6 00 00 00 01';

// Le hash est calculé une seule fois : bcrypt à coût 12 est lent.
let testHashPromise;
const getTestHash = () => {
  testHashPromise ??= hashPassword(TEST_PASSWORD);
  return testHashPromise;
};

async function createUser({
  fullName = 'Utilisateur test',
  email,
  role = 'admin',
  password = TEST_PASSWORD,
  mustChangePassword = false,
  isActive = true,
  phone = role === 'super_admin' ? TEST_PHONE : null,
}) {
  const passwordHash = password === TEST_PASSWORD ? await getTestHash() : await hashPassword(password);
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, must_change_password, is_active, phone)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, email, role`,
    [fullName, email.toLowerCase(), passwordHash, role, mustChangePassword, isActive, phone]
  );
  return rows[0];
}

module.exports = { TEST_PASSWORD, TEST_PHONE, createUser };
