const { z } = require('zod');
const { passwordSchema } = require('./password.validator');

const emailSchema = z
  .string({ error: 'est obligatoire' })
  .trim()
  .toLowerCase()
  .email('doit être une adresse email valide')
  .max(160, 'ne doit pas dépasser 160 caractères');

const phoneSchema = z
  .string({ error: 'est obligatoire' })
  .trim()
  .regex(/^\+?[\d\s().-]{6,30}$/, 'doit être un numéro de téléphone valide (6 à 30 caractères : chiffres, espaces, +)');

const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: 'est obligatoire' }).min(1, 'est obligatoire'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string({ error: 'est obligatoire' }).min(1, 'est obligatoire'),
  newPassword: passwordSchema,
});

const verifyPhoneSchema = z.object({
  challengeToken: z.string({ error: 'est obligatoire' }).min(1, 'est obligatoire'),
  phone: z.string({ error: 'est obligatoire' }).trim().min(1, 'est obligatoire').max(30, 'ne doit pas dépasser 30 caractères'),
});

const updateProfileSchema = z
  .object({
    fullName: z.string({ error: 'est obligatoire' }).trim().min(1, 'est obligatoire').max(120, 'ne doit pas dépasser 120 caractères').optional(),
    email: emailSchema.optional(),
    phone: phoneSchema.optional(),
  })
  .refine((data) => data.fullName !== undefined || data.email !== undefined || data.phone !== undefined, {
    message: 'Aucune modification fournie.',
  });

module.exports = { emailSchema, phoneSchema, loginSchema, changePasswordSchema, verifyPhoneSchema, updateProfileSchema };
