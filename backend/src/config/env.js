const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
dotenv.config({ path: path.join(ROOT_DIR, '.env'), quiet: true });

const positiveInt = (defaultValue) =>
  z.coerce.number({ error: 'doit être un nombre' }).int('doit être un entier').positive('doit être positif').default(defaultValue);

const megabytes = (defaultValue) =>
  z.coerce.number({ error: 'doit être un nombre' }).positive('doit être positif').default(defaultValue);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number({ error: 'doit être un nombre' }).int('doit être un entier').min(1).max(65535).default(4000),
    DATABASE_URL: z.string({ error: 'est obligatoire' }).min(1, 'est obligatoire'),
    DATABASE_URL_TEST: z.string().min(1).optional(),
    JWT_SECRET: z.string({ error: 'est obligatoire' }).min(1, 'est obligatoire'),
    JWT_EXPIRES_IN: z.string().min(1).default('8h'),
    FRONTEND_URL: z.string().url().default('http://localhost:5173'),
    UPLOAD_DIR: z.string().min(1).default('./uploads'),
    UPLOAD_DIR_TEST: z.string().min(1).default('./uploads-test'),
    MAX_PDF_MB: megabytes(50),
    MAX_PPT_MB: megabytes(100),
    MAX_IMAGE_MB: megabytes(5),
    LOGIN_MAX_FAILS_PER_ACCOUNT: positiveInt(5),
    LOGIN_MAX_FAILS_PER_IP: positiveInt(30),
    // La plage inclusive N à N-5 correspond aux six dernières pages.
    REF_SCAN_PAGES: positiveInt(6),
    EXTRACTION_TIMEOUT_MS: positiveInt(30000),
    SUPERADMIN_EMAIL: z.string().optional(),
    SUPERADMIN_PASSWORD: z.string().optional(),
    SUPERADMIN_NAME: z.string().optional(),
    SUPERADMIN_PHONE: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'test' && !env.DATABASE_URL_TEST) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DATABASE_URL_TEST'],
        message: 'est obligatoire en mode test',
      });
    }
  });

const toBytes = (mb) => Math.round(mb * 1024 * 1024);

function buildConfig(source) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.') || '(racine)'} : ${issue.message}`
    );
    throw new Error(`Configuration invalide, le serveur ne démarre pas :\n${lines.join('\n')}`);
  }
  const env = result.data;

  return Object.freeze({
    env: env.NODE_ENV,
    port: env.PORT,
    databaseUrl: env.NODE_ENV === 'test' ? env.DATABASE_URL_TEST : env.DATABASE_URL,
    jwt: Object.freeze({ secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN }),
    frontendUrl: env.FRONTEND_URL,
    uploadDir: path.resolve(ROOT_DIR, env.NODE_ENV === 'test' ? env.UPLOAD_DIR_TEST : env.UPLOAD_DIR),
    loginRateLimit: Object.freeze({
      perAccount: env.LOGIN_MAX_FAILS_PER_ACCOUNT,
      perIp: env.LOGIN_MAX_FAILS_PER_IP,
    }),
    references: Object.freeze({ scanPages: env.REF_SCAN_PAGES, timeoutMs: env.EXTRACTION_TIMEOUT_MS }),
    upload: Object.freeze({
      maxPdfBytes: toBytes(env.MAX_PDF_MB),
      maxPptBytes: toBytes(env.MAX_PPT_MB),
      maxImageBytes: toBytes(env.MAX_IMAGE_MB),
    }),
    superAdmin: Object.freeze({
      email: env.SUPERADMIN_EMAIL,
      password: env.SUPERADMIN_PASSWORD,
      fullName: env.SUPERADMIN_NAME,
      phone: env.SUPERADMIN_PHONE,
    }),
  });
}

let config;
try {
  config = buildConfig(process.env);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

module.exports = { config, buildConfig, ROOT_DIR };
