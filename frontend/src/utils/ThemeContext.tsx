import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

type Theme = 'light' | 'dark';
type ThemeCtx = { theme: Theme; toggle: () => void };

const Ctx = createContext<ThemeCtx>({ theme: 'light', toggle: () => {} });
const KEY = 'si-archives-theme';

function initialTheme(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'dark' || v === 'light') return v;
  } catch {
    /* stockage indisponible */
  }
  return 'light';
}

/** Pose `data-theme` sur la racine `.app` (les jetons CSS clair / sombre en dépendent). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const toggle = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* ignore */
    }
    document.body.style.background = theme === 'dark' ? '#0A1522' : '#F8F9FF';
  }, [theme]);

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return (
    <Ctx.Provider value={value}>
      <div className="app" data-theme={theme}>
        {children}
      </div>
    </Ctx.Provider>
  );
}

export const useTheme = () => useContext(Ctx);
