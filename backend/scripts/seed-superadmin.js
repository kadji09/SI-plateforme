const { z } = require('zod');
const pool = require('../src/db/pool');
const { config } = require('../src/config/env');
const { hashPassword } = require('../src/services/password.service');

const seedSchema = z.object({
  email: z.string().email('SUPERADMIN_EMAIL doit être une adresse valide'),
  password: z.string().min(1, 'SUPERADMIN_PASSWORD est obligatoire'),
  phone: z.string().regex(/^\+?[\d\s().-]{6,30}$/, 'SUPERADMIN_PHONE doit être un numéro de téléphone valide'),
  fullName: z.string().min(1, 'SUPERADMIN_NAME est obligatoire').max(120),
});

async function seedSuperAdmin() {
  const parsed = seedSchema.safeParse(config.superAdmin);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((issue) => `  - ${issue.message}`);
    throw new Error(`Variables du super admin invalides dans .env :\n${lines.join('\n')}`);
  }
  const { email, password, fullName, phone } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  const existing = await pool.query("SELECT id FROM users WHERE role = 'super_admin' LIMIT 1");
  if (existing.rowCount > 0) {
    // Base créée avant l'ajout du téléphone : on le renseigne, sans toucher au reste du compte.
    const filled = await pool.query(
      "UPDATE users SET phone = $1, updated_at = now() WHERE role = 'super_admin' AND phone IS NULL",
      [phone]
    );
    console.log(
      filled.rowCount > 0
        ? 'Numéro de téléphone du super admin enregistré.'
        : 'Un super admin existe déjà : aucune action effectuée.'
    );
    return;
  }

  const taken = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (taken.rowCount > 0) {
    throw new Error(`L'email ${normalizedEmail} est déjà utilisé par un autre compte.`);
  }

  const passwordHash = await hashPassword(password);
  try {
    await pool.query(
      "INSERT INTO users (full_name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, 'super_admin')",
      [fullName, normalizedEmail, phone, passwordHash]
    );
  } catch (err) {
    if (err.code === '23505') {
      console.log('Un super admin existe déjà : aucune action effectuée.');
      return;
    }
    throw err;
  }
  console.log(`Super admin créé : ${normalizedEmail}`);
}

seedSuperAdmin()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error(err.message);
    await pool.end();
    process.exitCode = 1;
  });
