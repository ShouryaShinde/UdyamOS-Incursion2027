export default function Logo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8.5" fill="#111827" />
        <path
          d="M9 11.25h14M9 16.25h9.5M9 21.25h5.5"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="22.5" cy="20.75" r="3.4" fill="#059669" />
      </svg>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-[#0F172A]">
          Udyam<span className="text-[#059669]">OS</span>
        </span>
      )}
    </div>
  );
}
