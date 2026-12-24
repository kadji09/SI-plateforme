const { z } = require('zod');

// Règle du cahier : 8 caractères minimum, au moins une lettre et un chiffre.
// bcrypt ne prend en compte que 72 octets : on refuse au-delà pour ne pas tronquer silencieusement.
const passwordSchema = z
  .string({ error: 'est obligatoire' })
  .min(8, 'doit contenir au moins 8 caractères')
  .regex(/[A-Za-z]/, 'doit contenir au moins une lettre')
  .regex(/\d/, 'doit contenir au moins un chiffre')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'ne doit pas dépasser 72 octets');

// Création de compte : aucune règle de complexité, seul un mot de passe non vide est exigé.
// (La limite de 72 octets reste une contrainte technique de bcrypt, pas une règle de mot de passe.)
const creationPasswordSchema = z
  .string({ error: 'est obligatoire' })
  .min(1, 'est obligatoire')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'ne doit pas dépasser 72 octets');

module.exports = { passwordSchema, creationPasswordSchema };
