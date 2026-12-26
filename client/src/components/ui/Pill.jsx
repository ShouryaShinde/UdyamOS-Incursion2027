export default function Pill({
  variant = 'yellow',
  size = 'md',
  className = '',
  children,
}) {
  const variants = {
    yellow: 'bg-brand-yellow text-brand-black border border-gold-border',
    green: 'bg-emerald-100 text-emerald-800 border border-emerald-300',
    red: 'bg-red-100 text-red-800 border border-red-300',
    blue: 'bg-sky-100 text-sky-800 border border-sky-300',
    dark: 'bg-emphasis text-white border border-emphasis',
    softYellow: 'bg-brand-yellow-soft text-ink border border-gold-border',
    muted: 'bg-card text-muted border border-border',
    white: 'bg-surface text-ink border border-border',
  };

  const sizes = {
    sm: 'px-2.5 py-1 text-[10px] tracking-[0.12em]',
    md: 'px-3.5 py-1.5 text-[11px] tracking-[0.14em]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-bold uppercase ${variants[variant] || variants.yellow} ${sizes[size] || sizes.md} ${className}`}
    >
      {children}
    </span>
  );
}
