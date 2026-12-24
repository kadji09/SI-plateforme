import { useTheme } from './ThemeContext';
import { ThemeIcon } from './Icons';

export default function ThemeToggle() {
  const { toggle } = useTheme();
  return (
    <button type="button" className="btn icon-btn" aria-label="Basculer entre mode clair et sombre" onClick={toggle}>
      <ThemeIcon />
    </button>
  );
}
