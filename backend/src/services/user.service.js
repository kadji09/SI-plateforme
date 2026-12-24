const { query } = require('../db/query');
const { AppError } = require('../utils/AppError');
const { hashPassword } = require('./password.service');
const { generateTemporaryPassword } = require('../utils/temporaryPassword');
const { buildPagination } = require('../utils/pagination');

// Colonnes exposées à l'API. Ne jamais ajouter password_hash ici.
const PUBLIC_COLUMNS = `id, full_name, email, phone, role, is_active, must_change_password, last_login_at, created_at`;

function toPublicUser(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isActive: row.is_active,
    mustChangePassword: row.must_change_password,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
  };
}

// Contient password_hash : usage interne uniquement (authentification), jamais renvoyé tel quel.
async function findUserRowById(id) {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0] || null;
}

// Contient password_hash : usage interne uniquement.
async function findUserRowByEmail(email) {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] || null;
}

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

async function listAdmins({ q, active, page, limit }) {
  const conditions = ["u.role = 'admin'"];
  const params = [];

  if (q) {
    params.push(`%${escapeLike(q)}%`);
    conditions.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
  }
  if (active !== undefined) {
    params.push(active);
    conditions.push(`u.is_active = $${params.length}`);
  }
  const where = conditions.join(' AND ');

  const countResult = await query(`SELECT COUNT(*)::int AS total FROM users u WHERE ${where}`, params);
  const total = countResult.rows[0].total;

  const listParams = [...params, limit, (page - 1) * limit];
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.role, u.is_active, u.must_change_password,
            u.last_login_at, u.created_at, COUNT(d.id)::int AS document_count
       FROM users u
       LEFT JOIN documents d ON d.uploaded_by = u.id
      WHERE ${where}
      GROUP BY u.id
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams
  );

  return {
    data: rows.map((row) => ({ ...toPublicUser(row), documentCount: row.document_count })),
    pagination: buildPagination({ page, limit, total }),
  };
}

async function createAdmin({ fullName, email, phone, password }) {
  const existing = await findUserRowByEmail(email);
  if (existing) {
    throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cet email.');
  }

  const generated = password ? null : generateTemporaryPassword();
  const passwordHash = await hashPassword(password || generated);

  let row;
  try {
    const result = await query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, must_change_password)
       VALUES ($1, $2, $3, $4, 'admin', true)
       RETURNING ${PUBLIC_COLUMNS}`,
      [fullName, email, phone ?? null, passwordHash]
    );
    row = result.rows[0];
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cet email.');
    }
    throw err;
  }

  return generated
    ? { user: toPublicUser(row), temporaryPassword: generated }
    : { user: toPublicUser(row) };
}

// Charge un admin ciblé. Le super admin est protégé : aucune modification ni suppression via l'API.
async function loadManagedAdmin(id) {
  const row = await findUserRowById(id);
  if (!row) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
  }
  if (row.role === 'super_admin') {
    throw new AppError(403, 'SUPER_ADMIN_PROTECTED', 'Le compte super admin ne peut pas être modifié via l’API.');
  }
  return row;
}

async function updateAdmin(id, { fullName, isActive }) {
  await loadManagedAdmin(id);
  const { rows } = await query(
    `UPDATE users
        SET full_name = COALESCE($2, full_name),
            is_active = COALESCE($3, is_active),
            updated_at = now()
      WHERE id = $1
      RETURNING ${PUBLIC_COLUMNS}`,
    [id, fullName ?? null, isActive ?? null]
  );
  return toPublicUser(rows[0]);
}

// Chaque compte (admin ou super admin) modifie ses propres données : jamais celles d'un autre.
async function updateOwnProfile(userId, { fullName, email, phone }) {
  if (email !== undefined) {
    const existing = await findUserRowByEmail(email);
    if (existing && existing.id !== userId) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cet email.');
    }
  }
  try {
    const { rows } = await query(
      `UPDATE users
          SET full_name = COALESCE($2, full_name),
              email = COALESCE($3, email),
              phone = COALESCE($4, phone),
              updated_at = now()
        WHERE id = $1
        RETURNING ${PUBLIC_COLUMNS}`,
      [userId, fullName ?? null, email ?? null, phone ?? null]
    );
    return toPublicUser(rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cet email.');
    }
    throw err;
  }
}

async function resetAdminPassword(id) {
  await loadManagedAdmin(id);
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  const { rows } = await query(
    `UPDATE users
        SET password_hash = $2, must_change_password = true, updated_at = now()
      WHERE id = $1
      RETURNING ${PUBLIC_COLUMNS}`,
    [id, passwordHash]
  );
  return { user: toPublicUser(rows[0]), temporaryPassword };
}

// Les documents de l'admin restent publiés : leur uploaded_by passe à NULL (ON DELETE SET NULL).
async function removeAdmin(id) {
  await loadManagedAdmin(id);
  await query('DELETE FROM users WHERE id = $1', [id]);
}

module.exports = {
  PUBLIC_COLUMNS,
  toPublicUser,
  findUserRowById,
  findUserRowByEmail,
  listAdmins,
  createAdmin,
  updateAdmin,
  updateOwnProfile,
  resetAdminPassword,
  removeAdmin,
};
