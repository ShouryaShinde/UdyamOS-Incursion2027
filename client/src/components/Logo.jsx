import { useAppData } from '../context/AppDataContext';

export default function Logo({ compact = false, light = false, showTagline = false }) {
  const { tr } = useAppData();
  return (
    <div className="inline-flex flex-col select-none">
      <div className="inline-flex items-center gap-2.5">
        <svg
          width="32"
          height="32"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0 rounded-[9px] outline-1 outline-border"
          aria-hidden="true"
        >
          <rect
            width="32"
            height="32"
            rx="9"
            fill={light ? '#FFC914' : '#111111'}
          />
          <path
            d="M9 11.25h14M9 16.25h9.5M9 21.25h5.5"
            stroke={light ? '#111111' : '#FFFFFF'}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <circle
            cx="22.5"
            cy="20.75"
            r="3.4"
            fill={light ? '#111111' : '#FFC914'}
          />
        </svg>
        {!compact && (
          <span
            className={`text-[20px] font-black tracking-[-0.03em] ${
              light ? 'text-white' : 'text-ink'
            }`}
          >
            UdyamOS
          </span>
        )}
      </div>
      {showTagline && !compact && (
        <span className="mt-2 inline-block w-fit rounded-md bg-brand-yellow px-3 py-1 text-sm font-bold text-brand-black">
          {tr('brand.tagline')}
        </span>
      )}
    </div>
  );
}
