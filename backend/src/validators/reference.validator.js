const { z } = require('zod');

const DOI_RE = /^10\.\d{4,9}\/\S+$/;

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

const currentMaxYear = () => new Date().getFullYear() + 1;

const optionalText = (max) =>
  z.string().trim().max(max, `ne doit pas dépasser ${max} caractères`).nullish().transform((v) => v || null);

const yearSchema = z
  .number({ error: 'doit être un nombre' })
  .int('doit être un entier')
  .nullish()
  .superRefine((year, ctx) => {
    if (year !== null && year !== undefined && (year < 1900 || year > currentMaxYear())) {
      ctx.addIssue({ code: 'custom', message: `doit être compris entre 1900 et ${currentMaxYear()}` });
    }
  })
  .transform((year) => year ?? null);

const doiSchema = z
  .string()
  .trim()
  .refine((v) => v === '' || DOI_RE.test(v), 'doit être un DOI valide (10.xxxx/…)')
  .nullish()
  .transform((v) => v || null);

// Seuls http et https : évite un lien javascript: affiché par le frontend.
const urlSchema = z
  .string()
  .trim()
  .max(2000, 'ne doit pas dépasser 2000 caractères')
  .refine((v) => v === '' || isHttpUrl(v), 'doit être une URL http ou https')
  .nullish()
  .transform((v) => v || null);

const referenceItemSchema = z.object({
  rawText: z.string({ error: 'est obligatoire' }).trim().min(1, 'est obligatoire').max(2000, 'ne doit pas dépasser 2000 caractères'),
  authors: optionalText(300),
  year: yearSchema,
  doi: doiSchema,
  url: urlSchema,
});

const replaceReferencesSchema = z.object({
  items: z
    .array(referenceItemSchema, { error: 'doit être une liste' })
    .max(200, 'ne doit pas dépasser 200 références'),
});

module.exports = { replaceReferencesSchema, isHttpUrl };
