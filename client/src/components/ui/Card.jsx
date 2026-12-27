export default function Card({
  variant = 'default',
  className = '',
  children,
  ...props
}) {
  const variants = {
    default: 'bg-card border border-border text-ink',
    white: 'bg-surface border border-border text-ink',
    dark: 'bg-emphasis border border-ink text-white',
    yellow: 'bg-brand-yellow border border-brand-yellow text-brand-black',
    softYellow: 'bg-brand-yellow-soft border border-gold-border text-ink',
  };

  return (
    <div
      className={`rounded-2xl ${variants[variant] || variants.default} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
