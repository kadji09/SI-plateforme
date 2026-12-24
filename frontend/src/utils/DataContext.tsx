import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AdminUser, ArchiveDoc, JournalCat, JournalEntry } from './types';
import { SEED_DOCS } from './data';
import { SEED_JOURNAL, SEED_USERS } from './mocks';
import { addMonths, toIsoDay } from './dates';

type LogInput = { user: string; cats: JournalCat[]; tag: string; tagCls: string; action: string; detail: string };

type DataCtx = {
  docs: ArchiveDoc[];
  users: AdminUser[];
  journal: JournalEntry[];
  /** Écrit une ligne dans le journal (chaque action d’administration doit le faire). */
  log: (e: LogInput) => void;
  saveDoc: (doc: ArchiveDoc, isNew: boolean, actor: string, refsChanged: boolean) => void;
  deleteDoc: (id: string, actor: string) => void;
  addUser: (u: Omit<AdminUser, 'id' | 'role' | 'disabled'> & { months: number }, actor: string) => void;
  updateUser: (id: string, patch: Partial<Pick<AdminUser, 'firstName' | 'lastName' | 'email' | 'phone' | 'password'>>, actor: string) => void;
  extendUser: (id: string, months: number, actor: string) => void;
  setUserDisabled: (id: string, disabled: boolean, actor: string) => void;
  deleteUser: (id: string, actor: string) => void;
};

const Ctx = createContext<DataCtx | null>(null);
let seq = 100;

/**
 * Magasin en mémoire alimenté par les données d’exemple.
 * Brancher l’API (TanStack Query, section 8 du guide) en remplaçant ces actions.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [docs, setDocs] = useState<ArchiveDoc[]>(SEED_DOCS);
  const [users, setUsers] = useState<AdminUser[]>(SEED_USERS);
  const [journal, setJournal] = useState<JournalEntry[]>(SEED_JOURNAL);

  const log = useCallback((e: LogInput) => {
    const entry: JournalEntry = { id: `n${++seq}`, at: new Date().toISOString(), ip: '—', ...e };
    setJournal((j) => [entry, ...j]);
  }, []);

  const doc = (actor: string, action: string, detail: string) =>
    log({ user: actor, cats: ['doc'], tag: 'Document', tagCls: 'tag-pdf', action, detail });
  const acc = (actor: string, action: string, detail: string) =>
    log({ user: actor, cats: ['account'], tag: 'Compte', tagCls: 'tag-test', action, detail });

  const saveDoc: DataCtx['saveDoc'] = (d, isNew, actor, refsChanged) => {
    setDocs((list) => (isNew ? [d, ...list] : list.map((x) => (x.id === d.id ? d : x))));
    doc(actor, isNew ? 'Ajout' : 'Modification', d.title);
    if (!isNew && refsChanged) doc(actor, 'Références modifiées', `${d.title} : correction manuelle`);
  };

  const deleteDoc: DataCtx['deleteDoc'] = (id, actor) => {
    const d = docs.find((x) => x.id === id);
    setDocs((list) => list.filter((x) => x.id !== id));
    if (d) doc(actor, 'Suppression', d.title);
  };

  const addUser: DataCtx['addUser'] = (u, actor) => {
    const { months, ...rest } = u;
    const user: AdminUser = {
      ...rest,
      id: `u${++seq}`,
      role: 'admin',
      disabled: false,
      validUntil: toIsoDay(addMonths(new Date(), months)),
    };
    setUsers((l) => [...l, user]);
    acc(actor, 'Création d’admin', `${u.firstName} ${u.lastName}, validité ${months === 12 ? '1 an' : months + ' mois'}`);
  };

  const extendUser: DataCtx['extendUser'] = (id, months, actor) => {
    const u = users.find((x) => x.id === id);
    if (!u || !u.validUntil) return;
    const from = new Date(Math.max(Date.now(), new Date(u.validUntil + 'T00:00:00').getTime()));
    setUsers((l) =>
      l.map((x) => (x.id === id ? { ...x, validUntil: toIsoDay(addMonths(from, months)), disabled: false } : x)),
    );
    acc(actor, 'Prolongation', `${u.firstName} ${u.lastName}, +${months} mois`);
  };

  const setUserDisabled: DataCtx['setUserDisabled'] = (id, disabled, actor) => {
    const u = users.find((x) => x.id === id);
    if (!u) return;
    setUsers((l) => l.map((x) => (x.id === id ? { ...x, disabled } : x)));
    acc(actor, disabled ? 'Désactivation' : 'Réactivation', `${u.firstName} ${u.lastName}`);
  };

  const deleteUser: DataCtx['deleteUser'] = (id, actor) => {
    const u = users.find((x) => x.id === id);
    setUsers((l) => l.filter((x) => x.id !== id));
    if (u) acc(actor, 'Suppression', `${u.firstName} ${u.lastName}`);
  };

  const updateUser: DataCtx['updateUser'] = (id, patch, actor) => {
    const u = users.find((x) => x.id === id);
    if (!u) return;
    const next = { ...u, ...patch };
    setUsers((l) => l.map((x) => (x.id === id ? next : x)));
    acc(actor, 'Modification du profil', `${next.firstName} ${next.lastName}`);
  };

  const value = useMemo<DataCtx>(
    () => ({ docs, users, journal, log, saveDoc, deleteDoc, addUser, updateUser, extendUser, setUserDisabled, deleteUser }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [docs, users, journal],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData doit être utilisé dans <DataProvider>');
  return v;
}
