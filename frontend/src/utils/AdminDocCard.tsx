import { Link } from 'react-router-dom';
import type { ArchiveDoc } from './types';
import Cover from './Cover';
import { authorsLine, countRefs } from './helpers';

type Props = { doc: ArchiveDoc; onDelete: (doc: ArchiveDoc) => void };

export default function AdminDocCard({ doc, onDelete }: Props) {
  const n = countRefs(doc.refs);
  return (
    <article className="admin-doc">
      <Cover cover={doc.cover} initials={doc.initials} imageUrl={doc.profileImageUrl} />
      <div className="doc-body">
        <span className="doc-meta">{doc.date}</span>
        <h3 className="doc-title" style={{ margin: 0 }}><Link to={`/admin/documents/${doc.id}`} aria-label={`Voir le détail de ${doc.title}`}>{doc.title}</Link></h3>
        <span className="doc-authors">{authorsLine(doc.authors, 2)}</span>
        {doc.supervisors.length > 0 && <span className="doc-authors">Supervision : {doc.supervisors.join(', ')}</span>}
        <span className="doc-foot">
          <span className="tag tag-pdf">PDF</span>
          {doc.pptx && <span className="tag tag-pptx">PPTX</span>}
          {doc.test && <span className="tag tag-test">Test</span>}
          <span className="tag tag-ref">{n > 0 ? `Réf. ${n}` : 'Sans réf.'}</span>
        </span>
        <span className="acts">
          <Link to={`/admin/documents/${doc.id}/modifier`}>Modifier</Link>
          <button type="button" className="del" onClick={() => onDelete(doc)}>Supprimer</button>
        </span>
      </div>
    </article>
  );
}
