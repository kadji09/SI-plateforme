import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../utils/AuthContext';
import { useData } from '../../utils/DataContext';
import AdminDocCard from '../../utils/AdminDocCard';
import { SearchIcon } from '../../utils/Icons';
import { matchesQuery, plural, sortByDateDesc } from '../../utils/helpers';
import type { ArchiveDoc } from '../../utils/types';

/** Admin · Catalogue — route « /admin/catalogue » */
export default function AdminCatalogueScreen() {
  const { docs, deleteDoc } = useData();
  const { displayName } = useAuth();
  const [q, setQ] = useState('');

  const list = sortByDateDesc(docs.filter((d) => matchesQuery(d, q)));

  const onDelete = (d: ArchiveDoc) => {
    if (window.confirm(`Supprimer « ${d.title} » ? Cette action est définitive.`)) deleteDoc(d.id, displayName);
  };

  return (
    <>
      <div className="main-head rise">
        <h1>Catalogue</h1>
        <Link to="/admin/documents/nouveau" className="btn btn-tint">Ajouter un document</Link>
      </div>

      <div className="card filters rise d1">
        <div className="search">
          <SearchIcon />
          <input
            className="input"
            type="search"
            aria-label="Rechercher dans le catalogue"
            placeholder="Rechercher par titre, auteur ou description…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="count" role="status" aria-live="polite">{plural(list.length, 'document', 'documents')}</div>

      <div className="grid">
        {list.map((d) => (
          <AdminDocCard key={d.id} doc={d} onDelete={onDelete} />
        ))}
      </div>

      {list.length === 0 && (
        <div className="card empty">
          <b>Aucun document trouvé</b>
          <span className="s">Modifiez la recherche.</span>
        </div>
      )}
    </>
  );
}
