export default function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const base =
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-45';

  const variants = {
    primary: 'bg-brand-yellow text-brand-black hover:bg-[#F2BC0A] active:bg-[#E5B000]',
    secondary: 'bg-emphasis text-white hover:bg-emphasis-hover active:bg-black',
    outline: 'border border-border bg-surface text-ink hover:bg-card',
    muted: 'bg-card text-ink border border-border hover:bg-subtle',
    ghost: 'bg-transparent text-ink hover:bg-card',
    danger: 'border border-ink bg-surface text-ink hover:bg-emphasis hover:text-white',
  };

  const sizes = {
    sm: 'min-h-[38px] px-3.5 py-2 text-xs',
    md: 'min-h-[44px] px-5 py-2.5 text-sm',
    lg: 'min-h-[50px] px-6 py-3 text-base',
  };

  return (
    <button
      type={type}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
