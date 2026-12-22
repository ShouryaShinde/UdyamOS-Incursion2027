export default function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  const base =
    'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] disabled:cursor-not-allowed disabled:opacity-45';

  const variants = {
    primary: 'bg-[#FFC914] text-[#111111] hover:bg-[#F2BC0A] active:bg-[#E5B000]',
    secondary: 'bg-[#111111] text-white hover:bg-[#2A2A2A] active:bg-black',
    outline: 'border border-[#E4E4DF] bg-white text-[#111111] hover:bg-[#F5F6F1]',
    muted: 'bg-[#F5F6F1] text-[#111111] border border-[#E4E4DF] hover:bg-[#EAECE4]',
    ghost: 'bg-transparent text-[#111111] hover:bg-[#F5F6F1]',
    danger: 'border border-[#111111] bg-white text-[#111111] hover:bg-[#111111] hover:text-white',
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
