const { withTransaction } = require('../db/query');
const { AppError } = require('../utils/AppError');

const documentNotFound = () => new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document introuvable.');

// Un admin ne gère que ses propres documents ; le super admin gère tout.
// Un document dont l'auteur a été supprimé (uploaded_by NULL) n'est gérable que par le super admin.
function canManageDocument(user, row) {
  if (user.role === 'super_admin') return true;
  return row.uploaded_by !== null && row.uploaded_by === user.id;
}

function assertCanManageDocument(user, row) {
  if (!canManageDocument(user, row)) {
    throw new AppError(403, 'FORBIDDEN', 'Vous ne pouvez modifier ou supprimer que vos propres documents.');
  }
}

// Verrouille la ligne du document (FOR UPDATE), vérifie les droits, puis exécute l'action dans la transaction.
function withLockedDocument(documentId, user, action) {
  return withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM documents WHERE id = $1 FOR UPDATE', [documentId]);
    if (!rows[0]) throw documentNotFound();
    assertCanManageDocument(user, rows[0]);
    return action(client, rows[0]);
  });
}

module.exports = { documentNotFound, canManageDocument, assertCanManageDocument, withLockedDocument };
