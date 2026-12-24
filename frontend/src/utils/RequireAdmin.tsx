import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

/** Garde des routes /admin/* : redirige vers la connexion si aucun admin valide n’est connecté. */
export default function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/admin/connexion" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
