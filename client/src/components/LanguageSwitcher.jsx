import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import { getLanguageMeta, LANGUAGES } from '../i18n/translations';

export default function LanguageSwitcher({ className = '' }) {
  const { lang, setLang, tr } = useAppData();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const current = getLanguageMeta(lang);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${tr('common.language')}: ${current.fullName}`}
        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 text-xs font-bold text-ink transition-colors hover:bg-brand-yellow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:px-3"
      >
        <Globe className="h-4 w-4 shrink-0" strokeWidth={2} />
        <span className="hidden sm:inline">{current.fullName}</span>
        <span className="sm:hidden">{current.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          strokeWidth={2.2}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={tr('common.language')}
          className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-2xl border border-border bg-surface p-1.5 shadow-sm"
        >
          {LANGUAGES.map((item) => {
            const active = item.code === lang;
            return (
              <li key={item.code} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    setLang(item.code);
                    setOpen(false);
                  }}
                  className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold transition-colors ${
                    active
                      ? 'bg-brand-yellow text-brand-black'
                      : 'text-ink hover:bg-card'
                  }`}
                >
                  <span className="flex flex-col leading-tight">
                    <span>{item.fullName}</span>
                    {item.englishName !== item.fullName && (
                      <span
                        className={`text-[10px] font-bold ${
                          active ? 'text-brand-black/75' : 'text-muted'
                        }`}
                      >
                        {item.englishName}
                      </span>
                    )}
                  </span>
                  {active && <Check className="h-4 w-4 shrink-0" strokeWidth={2.6} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
