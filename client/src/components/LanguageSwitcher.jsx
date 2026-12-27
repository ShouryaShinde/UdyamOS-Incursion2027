import { useAppData } from '../context/AppDataContext';
import { LANGUAGES } from '../i18n/translations';

export default function LanguageSwitcher({ className = '' }) {
  const { lang, setLang, tr } = useAppData();

  return (
    <div
      className={`inline-flex items-center rounded-xl border border-border bg-card p-0.5 ${className}`}
      role="group"
      aria-label={tr('common.language')}
    >
      {LANGUAGES.map((item) => {
        const active = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            title={item.fullName}
            aria-pressed={active}
            onClick={() => setLang(item.code)}
            className={`min-h-[34px] cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
              active
                ? 'bg-emphasis text-white'
                : 'text-muted hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
