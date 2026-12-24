import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

type Ctx = { ue: string; setUe: (id: string) => void };
const C = createContext<Ctx>({ ue: 'all', setUe: () => {} });

/** Filtre « UE » de la barre du haut, partagé par la présentation et le catalogue. */
export function UeFilterProvider({ children }: { children: ReactNode }) {
  const [ue, setUe] = useState('all');
  const value = useMemo(() => ({ ue, setUe }), [ue]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export const useUeFilter = () => useContext(C);
