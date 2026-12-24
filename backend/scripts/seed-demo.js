const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const pool = require('../src/db/pool');
const { config, ROOT_DIR } = require('../src/config/env');
const { hashPassword } = require('../src/services/password.service');

const ADMIN_SEEDS = [
  { firstName: 'Awa', lastName: 'Ngono', email: 'awa.demo@exemple.cm', phone: '+237690000001' },
  { firstName: 'Jean', lastName: 'Manga', email: 'jean.demo@exemple.cm', phone: '+237690000002' },
];

const DOCUMENT_SEEDS = [
  { title: 'Étude des systèmes d’information', date: '2024-03-15', authors: ['Awa Ngono'] },
  { title: 'Architecture des réseaux campus', date: '2024-06-20', authors: ['Jean Manga'] },
  { title: 'Gestion des données universitaires', date: '2024-11-08', authors: ['Awa Ngono', 'Jean Manga'] },
  { title: 'Sécurité des réseaux sans fil', date: '2025-02-12', authors: ['Jean Manga'] },
  { title: 'Conception d’une plateforme documentaire', date: '2025-05-30', authors: ['Awa Ngono'] },
  { title: 'Supervision des infrastructures IP', date: '2025-10-17', authors: ['Jean Manga', 'Awa Ngono'] },
  { title: 'Analyse des performances applicatives', date: '2026-03-09', authors: ['Awa Ngono'] },
  { title: 'Résilience des services réseau', date: '2026-06-24', authors: ['Jean Manga'] },
];

const REQUIRED_COLUMNS = {
  users: ['first_name', 'last_name', 'email', 'phone', 'password_hash', 'role', 'is_active', 'must_change_password', 'valid_until', 'created_by'],
  documents: ['title', 'doc_date', 'authors', 'supervisors', 'pdf_path', 'pdf_original_name', 'pdf_size', 'uploaded_by'],
};

async function assertDemoSchema(client) {
  const { rows } = await client.query(
    `SELECT table_name, column_name
       FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = ANY($1::text[])`,
    [Object.keys(REQUIRED_COLUMNS)]
  );
  const found = new Map();
  for (const { table_name: table, column_name: column } of rows) {
    if (!found.has(table)) found.set(table, new Set());
    found.get(table).add(column);
  }

  const missing = [];
  for (const [table, columns] of Object.entries(REQUIRED_COLUMNS)) {
    if (!found.has(table)) missing.push(`table ${table}`);
    for (const column of columns) {
      if (!found.get(table)?.has(column)) missing.push(`${table}.${column}`);
    }
  }
  if (missing.length) {
    throw new Error(`Schéma de démonstration incomplet : ${missing.join(', ')}. Corrigez les migrations avant seed:demo.`);
  }
}

async function seedDemo() {
  const client = await pool.connect();
  const storedFiles = [];
  let transactionStarted = false;
  try {
    await assertDemoSchema(client);

    const superAdmin = await client.query("SELECT id FROM users WHERE role = 'super_admin' LIMIT 1");
    if (!superAdmin.rowCount) {
      throw new Error('Aucun super admin : exécutez npm run seed:superadmin avant seed:demo.');
    }

    const existing = await client.query(
      `SELECT
         EXISTS (SELECT 1 FROM users WHERE email = ANY($1::text[])) AS has_users,
         EXISTS (SELECT 1 FROM documents WHERE title = ANY($2::text[])) AS has_documents`,
      [
        ADMIN_SEEDS.map(({ email }) => email),
        DOCUMENT_SEEDS.map(({ title }) => title),
      ]
    );
    if (existing.rows[0].has_users || existing.rows[0].has_documents) {
      throw new Error('Des données de démonstration (ou des identifiants réservés) existent déjà; aucune donnée n’a été modifiée.');
    }

    const fixturePath = path.join(ROOT_DIR, 'tests', 'fixtures', 'pdfs', 'refs-numbered-10p.pdf');
    const pdf = await fs.readFile(fixturePath);
    await fs.mkdir(path.join(config.uploadDir, 'pdf'), { recursive: true });

    await client.query('BEGIN');
    transactionStarted = true;
    const adminIds = new Map();
    for (const admin of ADMIN_SEEDS) {
      const randomPassword = crypto.randomBytes(32).toString('base64url');
      const passwordHash = await hashPassword(randomPassword);
      const { rows } = await client.query(
        `INSERT INTO users
           (first_name, last_name, email, phone, password_hash, role, must_change_password, valid_until, created_by)
         VALUES ($1, $2, $3, $4, $5, 'admin', true, now() + interval '12 months', $6)
         RETURNING id`,
        [admin.firstName, admin.lastName, admin.email, admin.phone, passwordHash, superAdmin.rows[0].id]
      );
      adminIds.set(admin.email, rows[0].id);
    }

    for (const [index, document] of DOCUMENT_SEEDS.entries()) {
      const storedName = `${crypto.randomUUID()}.pdf`;
      const filePath = path.join(config.uploadDir, 'pdf', storedName);
      storedFiles.push(filePath);
      await fs.writeFile(filePath, pdf, { flag: 'wx' });

      const owner = ADMIN_SEEDS[index % ADMIN_SEEDS.length];
      await client.query(
        `INSERT INTO documents
           (title, doc_date, authors, supervisors, pdf_path, pdf_original_name, pdf_size, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          document.title,
          document.date,
          document.authors,
          ['Dr Tale'],
          storedName,
          `${String(index + 1).padStart(2, '0')}-rapport-demo.pdf`,
          pdf.length,
          adminIds.get(owner.email),
        ]
      );
    }

    await client.query('COMMIT');
    transactionStarted = false;
    console.log('Données de démonstration créées : 2 comptes admin, 8 documents.');
  } catch (error) {
    if (transactionStarted) {
      await client.query('ROLLBACK');
    }
    await Promise.all(storedFiles.map((filePath) => fs.rm(filePath, { force: true })));
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seedDemo()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { seedDemo, assertDemoSchema };
