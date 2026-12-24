import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../utils/DataContext';
import Cover from '../utils/Cover';
import { BackIcon, ExpandIcon, ExternalIcon } from '../utils/Icons';
import { countRefs } from '../utils/helpers';
import type { DocFile } from '../utils/types';

function FileRow({ tag, tagCls, file, primary }: { tag: string; tagCls: string; file: DocFile; primary?: boolean }) {
  return (
    <div className="file">
      <span className={`tag ${tagCls}`}>{tag}</span>
      <div>
        <div className="m">{file.name}</div>
        <div className="s" style={{ fontSize: 12 }}>{file.size}</div>
      </div>
      <a
        href={file.url ?? '#'}
        target={file.url ? '_blank' : undefined}
        rel="noopener"
        className={`btn ${primary ? 'btn-primary' : ''}`}
        style={{ padding: '9px 12px' }}
        onClick={(e) => {
          if (!file.url) e.preventDefault(); // pas encore de fichier réel : brancher l’API de téléchargement
        }}
      >
        Ouvrir
      </a>
    </div>
  );
}

/** Page d’un document — route « /documents/:id » */
export default function DocumentScreen({ adminMode = false }: { adminMode?: boolean }) {
  const { id } = useParams();
  const { docs } = useData();
  const [full, setFull] = useState(false);

  const d = docs.find((x) => x.id === id);

  if (!d) {
    return (
      <main className="wrap">
        <div className="card empty">
          <b>Document introuvable</b>
          <span className="s">Ce document n’existe pas ou a été supprimé.</span>
          <Link to={adminMode ? '/admin/catalogue' : '/catalogue'} className="btn btn-primary">Retour au catalogue</Link>
        </div>
      </main>
    );
  }

  const n = countRefs(d.refs);
  const formats = ['PDF', ...(d.pptx ? ['PPTX'] : []), ...(d.test ? ['Site de test'] : [])].join(' · ');

  return (
    <main className="wrap" style={{ gap: 24 }}>
      <nav className="crumbs rise" aria-label="Fil d’Ariane">
        <Link to={adminMode ? '/admin/catalogue' : '/catalogue'}><BackIcon />Catalogue</Link>
        <span aria-hidden="true">/</span>
        <span>{d.year}</span>
        {adminMode && <Link to={`/admin/documents/${d.id}/modifier`} className="btn btn-tint" style={{ marginLeft: 'auto' }}>Modifier</Link>}
      </nav>

      <section className="doc-hero rise d1">
        <Cover cover={d.cover} initials={d.initials} imageUrl={d.profileImageUrl} />
        <div>
          <div className="m" style={{ fontSize: 12, color: 'var(--link)', fontWeight: 600 }}>{d.year} · {d.date}</div>
          <h1>{d.title}</h1>
          <div className="facts">
            <div className="fact"><span>Année</span><b>{d.year}</b></div>
            <div className="fact"><span>Publié le</span><b>{d.date}</b></div>
            <div className="fact"><span>Formats</span><b>{formats}</b></div>
          </div>
        </div>
      </section>

      <div className="doc-layout">
        <div className="stack">
          <section className="card panel rise d2">
            <h2>Description</h2>
            <p>{d.desc}</p>
          </section>

          <section className="card panel rise d3">
            <h2>Auteurs</h2>
            <ul className="people">
              {d.authors.map((a, i) => <li key={i}>{a}</li>)}
            </ul>
            {d.supervisors.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                <span className="sub">Sous la supervision de</span>
                <ul className="people sup">
                  {d.supervisors.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
            )}
          </section>

          <section className="card panel refs-panel rise d4">
            <div className="refs-head">
              <h2>Références <span className="count" style={{ fontWeight: 500 }}>{n > 0 ? `(${n})` : ''}</span></h2>
              {n > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFull((f) => !f)}
                  aria-label={full ? 'Réduire les références' : 'Agrandir les références'}
                >
                  <ExpandIcon />
                  {full ? 'Réduire' : 'Agrandir'}
                </button>
              )}
            </div>
            {n > 0 ? (
              <>
                <div className={`refs-text-big ${full ? 'full' : ''}`}>{d.refs}</div>
                <span className="count">Texte extrait automatiquement du PDF</span>
              </>
            ) : (
              <p>Aucune référence n’a été enregistrée pour ce document.</p>
            )}
          </section>
        </div>

        <aside className="cta rise d2">
          {d.test && (
            <div className="card panel" style={{ gap: 10, borderColor: 'var(--accent)' }}>
              <h2>Site de test</h2>
              <a href={d.test.url} target="_blank" rel="noopener" className="btn btn-primary btn-lg btn-block">
                Accéder au site de test
                <ExternalIcon />
              </a>
              <span className="s" style={{ fontSize: 12 }}>Lien externe, s’ouvre dans un nouvel onglet.</span>
            </div>
          )}
          <div className="card panel">
            <h2>Fichiers</h2>
            <FileRow tag="PDF" tagCls="tag-pdf" file={d.pdf} primary />
            {d.pptx && <FileRow tag="PPTX" tagCls="tag-pptx" file={d.pptx} />}
          </div>
        </aside>
      </div>
    </main>
  );
}
