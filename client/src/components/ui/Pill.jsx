export default function Pill({
  variant = 'yellow',
  size = 'md',
  className = '',
  children,
}) {
  const variants = {
<<<<<<< HEAD
    yellow: 'bg-brand-yellow text-brand-black',
    dark: 'bg-emphasis text-white',
    softYellow: 'bg-brand-yellow-soft text-ink border border-gold-border',
    muted: 'bg-card text-muted border border-border',
    white: 'bg-surface text-ink border border-border',
=======
    yellow: 'bg-[#FFC914] text-[#111111] border border-[#E6B400]',
    green: 'bg-emerald-100 text-emerald-800 border border-emerald-300',
    red: 'bg-red-100 text-red-800 border border-red-300',
    blue: 'bg-sky-100 text-sky-800 border border-sky-300',
    dark: 'bg-[#111111] text-white border border-[#111111]',
    softYellow: 'bg-[#FFF4C2] text-[#111111] border border-[#EED87B]',
    muted: 'bg-[#F5F6F1] text-[#666666] border border-[#E4E4DF]',
    white: 'bg-white text-[#111111] border border-[#E4E4DF]',
>>>>>>> b0cfacdc37f2553c7ff9d94cd6ede6bebacffb16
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
