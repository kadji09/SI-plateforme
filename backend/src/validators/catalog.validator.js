const { z } = require('zod');
const { paginationFields } = require('./pagination.validator');

const booleanQuery = z
  .enum(['true', 'false'], { error: 'doit valoir true ou false' })
  .optional()
  .transform((value) => (value === undefined ? undefined : value === 'true'));

const listDocumentsQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100, 'ne doit pas dépasser 100 caractères')
    .optional()
    .transform((value) => value || undefined),
  year: z.coerce
    .number({ error: 'doit être un nombre' })
    .int('doit être un entier')
    .min(1980, 'doit être au moins 1980')
    .max(new Date().getFullYear() + 1, 'ne peut pas dépasser l’année prochaine')
    .optional(),
  hasPpt: booleanQuery,
  sort: z
    .enum(['date_desc', 'date_asc', 'title_asc'], { error: 'doit valoir date_desc, date_asc ou title_asc' })
    .default('date_desc'),
  ...paginationFields({ defaultLimit: 12, maxLimit: 50 }),
});

module.exports = { listDocumentsQuerySchema };
