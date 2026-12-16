import { useEffect, useState } from 'react';
import { MoonIcon, SunIcon } from './icons';
import { applyTheme, preferredTheme, setTheme, type Theme } from '../lib/theme';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setThemeState] = useState<Theme>(() => (typeof window === 'undefined' ? 'light' : preferredTheme()));

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      onClick={() => {
        setTheme(next);
        setThemeState(next);
      }}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-ink-soft transition duration-200 ease-out hover:bg-paper-100 hover:text-ink active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss-500 focus-visible:ring-offset-2 focus-visible:ring-offset-paper-50 ${className}`}
    >
      {theme === 'dark' ? <SunIcon width={16} height={16} /> : <MoonIcon width={16} height={16} />}
    </button>
  );
}

