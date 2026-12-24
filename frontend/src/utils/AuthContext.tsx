import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AdminUser } from './types';
import { useData } from './DataContext';
import { userStatus } from './helpers';

export type LoginResult = { ok: true } | { ok: false; reason: 'invalid' | 'blocked' | 'phone_required' | 'invalid_phone' };

type AuthCtx = {
  user: AdminUser | null;
  displayName: string;
  login: (identifier: string, password: string, phone?: string) => LoginResult;
  logout: () => void;
};

const normalizePhone = (v: string) => v.replace(/[\s\-().]/g, '');

const Ctx = createContext<AuthCtx | null>(null);
const KEY = 'si-archives-admin-session';

/**
 * Authentification SIMULÉE (identifiant = e-mail, mot de passe de démo « admin »).
 * À remplacer par POST /api/auth/login · /api/auth/logout (voir guide §8).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { users, log } = useData();
  const [userId, setUserId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  });

  // Un compte qui expire ou est désactivé perd immédiatement l’accès.
  const found = users.find((u) => u.id === userId) ?? null;
  const user = found && (userStatus(found) === 'expired' || userStatus(found) === 'disabled') ? null : found;

  const login = useCallback(
    (identifier: string, password: string, phone?: string): LoginResult => {
      const id = identifier.trim().toLowerCase();
      const u = users.find((x) => x.email.toLowerCase() === id);
      const name = u ? `${u.firstName} ${u.lastName}` : identifier.trim() || 'Inconnu';

      if (!u || u.password !== password) {
        log({ user: u ? name : identifier.trim(), cats: ['login', 'fail'], tag: 'Échec', tagCls: 'tag-err', action: 'Connexion refusée', detail: 'Identifiant ou mot de passe incorrect' });
        return { ok: false, reason: 'invalid' };
      }
      const st = userStatus(u);
      if (st === 'expired' || st === 'disabled') {
        log({ user: name, cats: ['login', 'fail'], tag: 'Échec', tagCls: 'tag-err', action: 'Connexion refusée', detail: st === 'expired' ? 'Compte expiré' : 'Compte désactivé' });
        return { ok: false, reason: 'blocked' };
      }
      if (u.role === 'super_admin') {
        if (phone === undefined) {
          return { ok: false, reason: 'phone_required' };
        }
        if (!phone.trim() || normalizePhone(phone) !== normalizePhone(u.phone)) {
          log({ user: name, cats: ['login', 'fail'], tag: 'Échec', tagCls: 'tag-err', action: 'Connexion refusée', detail: 'Numéro de téléphone incorrect' });
          return { ok: false, reason: 'invalid_phone' };
        }
      }
      log({ user: name, cats: ['login'], tag: 'Accès', tagCls: 'tag-pptx', action: 'Connexion réussie', detail: '—' });
      try {
        sessionStorage.setItem(KEY, u.id);
      } catch {
        /* ignore */
      }
      setUserId(u.id);
      return { ok: true };
    },
    [users, log],
  );

  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    setUserId(null);
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({ user, displayName: user ? `${user.firstName} ${user.lastName}` : '', login, logout }),
    [user, login, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return v;
}
