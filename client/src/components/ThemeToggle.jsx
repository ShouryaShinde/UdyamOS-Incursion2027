import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';

export default function ThemeToggle() {
  const { tr } = useAppData();
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');
  const Icon = dark ? Sun : Moon;

  function toggleTheme() {
    const theme = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try {
      localStorage.setItem('udyamos_theme', theme);
    } catch {
      // The current tab can still switch themes without storage.
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-label={tr('common.darkMode')}
      aria-checked={dark}
      title={dark ? tr('common.switchToLight') : tr('common.switchToDark')}
      onClick={toggleTheme}
      className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-card text-ink transition-colors hover:bg-brand-yellow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-checked:text-brand-yellow"
    >
      <Icon aria-hidden="true" className="size-5" strokeWidth={2} />
    </button>
  );
}
