import { useSearchParams } from 'react-router-dom';
import { useData } from '../utils/DataContext';
import DocCard from '../utils/DocCard';
import { SearchIcon } from '../utils/Icons';
import { groupByYear, matchesQuery, plural, yearsOf } from '../utils/helpers';

/** Catalogue — route « /catalogue » (filtres partageables : ?annee=2026&q=guide) */
export default function CatalogueScreen() {
  const { docs } = useData();
  const [params, setParams] = useSearchParams();

  const year = params.get('annee') ?? 'all';
  const q = params.get('q') ?? '';

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const list = docs.filter((d) => (year === 'all' || String(d.year) === year) && matchesQuery(d, q));
  const groups = groupByYear(list);
  const yearChips = ['all', ...yearsOf(docs).map(String)];

  return (
    <main className="wrap">
      <div className="pagehead rise">
        <h1>Catalogue des archives</h1>
        <p>Documents classés par année de publication.</p>
      </div>

      <div className="card filters rise d1">
        <div className="search">
          <SearchIcon />
          <input
            className="input"
            type="search"
            aria-label="Rechercher un document"
            placeholder="Rechercher par titre, auteur ou description…"
            value={q}
            onChange={(e) => setParam('q', e.target.value || null)}
          />
        </div>
        <div className="chips" role="group" aria-label="Filtrer par année">
          {yearChips.map((y) => (
            <button
              key={y}
              type="button"
              className={`chip ${year === y ? 'on' : ''}`}
              aria-pressed={year === y}
              onClick={() => setParam('annee', y === 'all' ? null : y)}
            >
              {y === 'all' ? 'Toutes' : y}
            </button>
          ))}
        </div>
      </div>

      <div className="count" role="status" aria-live="polite">
        {plural(list.length, 'document trouvé', 'documents trouvés')}
      </div>

      {groups.map((g) => (
        <section key={g.year}>
          <div className="yh">
            <h2>{g.year}</h2>
            <span>{plural(g.docs.length, 'document', 'documents')}</span>
          </div>
          <div className="grid">
            {g.docs.map((d) => (
              <DocCard key={d.id} doc={d} />
            ))}
          </div>
        </section>
      ))}

      {list.length === 0 && (
        <div className="card empty">
          <b>Aucun document trouvé</b>
          <span className="s">Essayez un autre mot-clé, un autre nom d’auteur ou retirez un filtre.</span>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setParams({}, { replace: true });
            }}
          >
            Réinitialiser les filtres
          </button>
        </div>
      )}
    </main>
  );
}
