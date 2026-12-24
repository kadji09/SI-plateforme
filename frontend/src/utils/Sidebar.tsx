import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { CatalogueIcon, JournalIcon, LogoutIcon, UsersIcon } from './Icons';
import ThemeToggle from './ThemeToggle';

const navCls = ({ isActive }: { isActive: boolean }) => (isActive ? 'on' : undefined);

/** Barre latérale de l’administration (devient une barre horizontale sous 760 px, via le CSS). */
export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = () => {
    logout();
    navigate('/admin/connexion');
  };

  return (
    <aside className="side">
      <div className="side-brand">
        <img src="/seal.png" alt="Logo" />
        <div>
          <b>Plateforme d’archivage</b>
          <span>Projets de SI · Administration</span>
        </div>
      </div>

      <nav aria-label="Administration">
        <NavLink to="/admin/catalogue" className={navCls}><CatalogueIcon />Catalogue</NavLink>
        <NavLink to="/admin/utilisateurs" className={navCls}><UsersIcon />Utilisateurs</NavLink>
        <NavLink to="/admin/journal" className={navCls}><JournalIcon />Journal</NavLink>
      </nav>

      <div className="side-foot">
        <NavLink to="/admin/profil" className={({ isActive }) => `side-profile${isActive ? ' on' : ''}`}>
          <b>{user?.firstName} {user?.lastName}</b>
          <span>{user?.role === 'super_admin' ? 'Super administrateur' : 'Administrateur'}</span>
        </NavLink>
        <ThemeToggle />
        <button type="button" className="btn icon-btn" aria-label="Se déconnecter" title="Se déconnecter" onClick={onLogout}>
          <LogoutIcon />
        </button>
      </div>
    </aside>
  );
}
