import { Link, NavLink } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

const navCls = ({ isActive }: { isActive: boolean }) => (isActive ? 'on' : undefined);

/** Barre du haut de l’espace public. */
export default function Topbar() {
  return (
    <div className="topbar">
      <div className="topbar-in">
        <Link className="brand" to="/">
          <img src="/seal.png" alt="Logo" />
          <div>
            <b>Plateforme d’archivage</b>
            <span>des projets de SI</span>
          </div>
        </Link>
        <nav className="nav" aria-label="Navigation principale">
          <NavLink to="/" end className={navCls}>Présentation</NavLink>
          <NavLink to="/catalogue" className={navCls}>Catalogue</NavLink>
        </nav>
        <div className="topbar-tools">
          <ThemeToggle />
          <Link to="/admin/connexion" className="btn">Se connecter</Link>
        </div>
      </div>
    </div>
  );
}
