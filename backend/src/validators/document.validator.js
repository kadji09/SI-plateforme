const { z } = require('zod');
const { paginationFields } = require('./pagination.validator');

const titleSchema = z
  .string({ error: 'est obligatoire' })
  .trim()
  .min(1, 'est obligatoire')
  .max(200, 'ne doit pas dépasser 200 caractères');

const descriptionSchema = z
  .string({ error: 'doit être un texte' })
  .max(2000, 'ne doit pas dépasser 2000 caractères');

// Vérifie une date AAAA-MM-JJ : format, date réelle, année >= 1980, pas plus d'un an dans le futur.
function dateProblem(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return 'doit être au format AAAA-MM-JJ';

  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const real = new Date(Date.UTC(year, month - 1, day));
  if (real.getUTCFullYear() !== year || real.getUTCMonth() !== month - 1 || real.getUTCDate() !== day) {
    return 'n’est pas une date valide';
  }
  if (year < 1980) return 'doit être postérieure ou égale à 1980';

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const latestAllowed = `${now.getUTCFullYear() + 1}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`;
  if (value > latestAllowed) return 'ne peut pas être postérieure de plus d’un an à aujourd’hui';

  return null;
}

const dateSchema = z.string({ error: 'est obligatoire' }).superRefine((value, ctx) => {
  const problem = dateProblem(value);
  if (problem) ctx.addIssue({ code: 'custom', message: problem });
});

// Accepte true/false en texte (multipart) ou en booléen (JSON).
const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .optional()
  .transform((value) => value === true || value === 'true');

const createDocumentSchema = z.object({
  title: titleSchema,
  date: dateSchema,
  description: descriptionSchema.optional(),
});

const updateDocumentSchema = z.object({
  title: titleSchema.optional(),
  date: dateSchema.optional(),
  description: descriptionSchema.optional(),
  removePpt: booleanish,
  removeImage: booleanish,
});

const listMineQuerySchema = z.object(paginationFields({ defaultLimit: 12, maxLimit: 50 }));

module.exports = {
  createDocumentSchema,
  updateDocumentSchema,
  listMineQuerySchema,
  dateProblem,
};
