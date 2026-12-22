export default function IconCircle({
  icon: Icon,
  size = 'md',
  variant = 'yellow',
  className = '',
}) {
  const sizes = {
    sm: { wrap: 'h-9 w-9', icon: 'h-4 w-4' },
    md: { wrap: 'h-12 w-12', icon: 'h-5 w-5' },
    lg: { wrap: 'h-14 w-14', icon: 'h-6 w-6' },
  };

  const variants = {
    yellow: 'bg-[#FFC914] text-[#111111]',
    black: 'bg-[#111111] text-white',
    white: 'bg-white border border-[#E4E4DF] text-[#111111]',
  };

  const s = sizes[size] || sizes.md;

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${s.wrap} ${variants[variant] || variants.yellow} ${className}`}
      aria-hidden="true"
    >
      {Icon && <Icon className={s.icon} strokeWidth={2} />}
    </div>
  );
}
