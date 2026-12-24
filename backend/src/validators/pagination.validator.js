const { z } = require('zod');

function paginationFields({ defaultLimit, maxLimit }) {
  return {
    page: z.coerce
      .number({ error: 'doit être un nombre' })
      .int('doit être un entier')
      .min(1, 'doit être au moins 1')
      .default(1),
    limit: z.coerce
      .number({ error: 'doit être un nombre' })
      .int('doit être un entier')
      .min(1, 'doit être au moins 1')
      .max(maxLimit, `ne doit pas dépasser ${maxLimit}`)
      .default(defaultLimit),
  };
}

module.exports = { paginationFields };
