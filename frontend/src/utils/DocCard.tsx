import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ArchiveDoc } from './types';
import Cover from './Cover';
import { Caret, ExpandIcon } from './Icons';
import { authorsLine, countRefs } from './helpers';

type Props = { doc: ArchiveDoc; showRefs?: boolean };

/** Carte de document du catalogue public : toute la carte mène à /documents/:id. */
export default function DocCard({ doc, showRefs = true }: Props) {
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const n = countRefs(doc.refs);

  return (
    <article className="doc">
      <Cover cover={doc.cover} initials={doc.initials} imageUrl={doc.profileImageUrl} />
      <div className="doc-body">
        <span className="doc-meta">{doc.date}</span>
        <h3 className="doc-title">
          <Link to={`/documents/${doc.id}`}>{doc.title}</Link>
        </h3>
        <span className="doc-authors">{authorsLine(doc.authors, 2)}</span>
        <span className="doc-foot">
          <span className="tag tag-pdf">PDF</span>
          {doc.pptx && <span className="tag tag-pptx">PPTX</span>}
          {doc.test && <span className="tag tag-test">Site de test</span>}
        </span>

        {showRefs && n > 0 && (
          <>
            <button type="button" className="refs-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              <Caret className={`caret ${open ? 'open' : ''}`} />
              Références ({n})
            </button>
            <div className={`refs ${open ? 'open' : ''}`}>
              <div className="refs-in">
                <div className="refs-box">
                  <div className={`refs-text ${full ? 'full' : ''}`}>{doc.refs}</div>
                  <div className="refs-bar">
                    <button
                      type="button"
                      onClick={() => setFull((f) => !f)}
                      aria-label={full ? 'Réduire les références' : 'Agrandir les références'}
                    >
                      <ExpandIcon />
                      {full ? 'Réduire' : 'Agrandir'}
                    </button>
                    <span className="count">Texte extrait du PDF</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
