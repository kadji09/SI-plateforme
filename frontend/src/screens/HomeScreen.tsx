import { Link } from 'react-router-dom';
import { useData } from '../utils/DataContext';
import DocCard from '../utils/DocCard';
import { sortByDateDesc, yearsOf } from '../utils/helpers';

/** Présentation — route « / » */
export default function HomeScreen() {
  const { docs } = useData();

  const scoped = docs;
  const years = yearsOf(scoped);
  const rows = years.map((year) => ({ year, count: scoped.filter((d) => d.year === year).length }));
  const max = Math.max(1, ...rows.map((r) => r.count));
  const range =
    years.length === 0 ? '—' : years.length === 1 ? String(years[0]) : `${years[years.length - 1]}–${years[0]}`;
  const latest = sortByDateDesc(scoped).slice(0, 4);

  return (
    <main className="wrap" style={{ paddingTop: 48, gap: 40 }}>
      <section className="hero">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <h1 className="rise">Plateforme d’archivage des projets de SI</h1>
          <p className="rise d1">
            Archives numériques des projets de SI : rapports, mémoires et supports,
            classés par année.
          </p>
          <div className="rise d2" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/catalogue" className="btn btn-primary">Parcourir le catalogue</Link>
            <Link to="/admin/connexion" className="btn">Espace administrateur</Link>
          </div>
        </div>

        <div className="card bars rise d2">
          <div className="bars-head">
            <b className="h">Documents par année</b>
            <span className="m s" style={{ fontSize: 12 }}>{range}</span>
          </div>
          {rows.map((r) => (
            <div className="bar-row" key={r.year}>
              <span className="m">{r.year}</span>
              <i className="bar" style={{ width: `${Math.round((r.count / max) * 100)}%` }} />
              <span className="m" style={{ textAlign: 'right' }}>{r.count}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="stats">
        <div className="card stat rise d1">
          <div className="s" style={{ fontSize: 14, fontWeight: 600 }}>Documents publiés</div>
          <div className="m">{scoped.length}</div>
        </div>
        <div className="card stat rise d2">
          <div className="s" style={{ fontSize: 14, fontWeight: 600 }}>Avec présentation PowerPoint</div>
          <div className="m">{scoped.filter((d) => d.pptx).length}</div>
        </div>
        <div className="card stat rise d3">
          <div className="s" style={{ fontSize: 14, fontWeight: 600 }}>Années couvertes</div>
          <div className="m">{years.length}</div>
        </div>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="sec-head">
          <h2>Derniers ajouts</h2>
          <Link to="/catalogue" className="lnk" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>
            Voir tout le catalogue
          </Link>
        </div>
        <div className="grid g4">
          {latest.map((d) => (
            <DocCard key={d.id} doc={d} showRefs={false} />
          ))}
        </div>
      </section>
    </main>
  );
}
