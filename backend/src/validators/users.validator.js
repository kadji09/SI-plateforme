const { z } = require('zod');
const { emailSchema, phoneSchema } = require('./auth.validator');
const { creationPasswordSchema } = require('./password.validator');
const { paginationFields } = require('./pagination.validator');

const fullNameSchema = z
  .string({ error: 'est obligatoire' })
  .trim()
  .min(1, 'est obligatoire')
  .max(120, 'ne doit pas dépasser 120 caractères');

const listUsersQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100, 'ne doit pas dépasser 100 caractères')
    .optional()
    .transform((value) => value || undefined),
  active: z
    .enum(['true', 'false'], { error: 'doit valoir true ou false' })
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  ...paginationFields({ defaultLimit: 20, maxLimit: 100 }),
});

const createUserSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  phone: phoneSchema.optional(),
  password: creationPasswordSchema.optional(),
});

const updateUserSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    isActive: z.boolean({ error: 'doit être un booléen' }).optional(),
  })
  .refine((data) => data.fullName !== undefined || data.isActive !== undefined, {
    message: 'Aucune modification fournie.',
  });

module.exports = { listUsersQuerySchema, createUserSchema, updateUserSchema };
