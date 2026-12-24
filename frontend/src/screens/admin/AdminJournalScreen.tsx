import { useState } from 'react';
import { useData } from '../../utils/DataContext';
import { SearchIcon } from '../../utils/Icons';
import { formatDateTime } from '../../utils/dates';
import { fold } from '../../utils/helpers';
import type { JournalCat } from '../../utils/types';

const FILTERS: { id: 'all' | JournalCat; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'login', label: 'Connexions' },
  { id: 'doc', label: 'Documents' },
  { id: 'account', label: 'Comptes' },
  { id: 'fail', label: 'Échecs' },
];

const PAGE_SIZE = 10;

/** Admin · Journal d’activité — route « /admin/journal » (lecture seule) */
export default function AdminJournalScreen() {
  const { journal } = useData();
  const [f, setF] = useState<'all' | JournalCat>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);

  const terms = fold(q).split(/\s+/).filter(Boolean);
  const rows = journal.filter((r) => {
    if (f !== 'all' && !r.cats.includes(f)) return false;
    if (!terms.length) return true;
    const hay = fold([r.user, r.action, r.detail, r.tag].join(' '));
    return terms.every((t) => hay.includes(t));
  });

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const cur = Math.min(page, pages - 1);
  const visible = rows.slice(cur * PAGE_SIZE, (cur + 1) * PAGE_SIZE);

  return (
    <>
      <div className="main-head rise">
        <div>
          <h1>Journal d’activité</h1>
          <p>Historique daté des actions sur la plateforme, conservé pour la sécurité.</p>
        </div>
      </div>

      <div className="card filters rise d1">
        <div className="search">
          <SearchIcon />
          <input
            className="input"
            type="search"
            aria-label="Rechercher dans le journal"
            placeholder="Rechercher un utilisateur ou une action…"
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(0); }}
          />
        </div>
        <div className="chips" role="group" aria-label="Filtrer par type d’événement">
          {FILTERS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip ${f === c.id ? 'on' : ''}`}
              aria-pressed={f === c.id}
              onClick={() => { setF(c.id); setPage(0); }}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card gt rise d2" role="table" aria-label="Journal d’activité">
        <div className="gt-in">
          <div className="gt-row gt-head cols-log" role="row">
            <span role="columnheader">Date et heure</span>
            <span role="columnheader">Utilisateur</span>
            <span role="columnheader">Action</span>
            <span role="columnheader">Détail</span>
            <span role="columnheader">Adresse IP</span>
          </div>
          {visible.map((r) => (
            <div className="gt-row cols-log" role="row" key={r.id}>
              <span role="cell" className="m">{formatDateTime(r.at)}</span>
              <span role="cell">{r.user}</span>
              <span role="cell"><span className={`tag ${r.tagCls}`}>{r.tag}</span> {r.action}</span>
              <span role="cell" className="s">{r.detail}</span>
              <span role="cell" className="m">{r.ip}</span>
            </div>
          ))}
        </div>
      </div>

      {rows.length === 0 && (
        <div className="card empty">
          <b>Aucun événement</b>
          <span className="s">Aucune entrée ne correspond à ce filtre.</span>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <span className="count">{visible.length} sur {rows.length} {rows.length > 1 ? 'événements' : 'événement'}</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn" disabled={cur === 0} onClick={() => setPage(cur - 1)}>Précédent</button>
          <button type="button" className="btn" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>Suivant</button>
        </div>
      </div>
    </>
  );
}
