export default function Card({
  variant = 'default',
  className = '',
  children,
  ...props
}) {
  const variants = {
    default: 'bg-[#F5F6F1] border border-[#E4E4DF] text-[#111111]',
    white: 'bg-white border border-[#E4E4DF] text-[#111111]',
    dark: 'bg-[#111111] border border-[#111111] text-white',
    yellow: 'bg-[#FFC914] border border-[#FFC914] text-[#111111]',
    softYellow: 'bg-[#FFF4C2] border border-[#F0D975] text-[#111111]',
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
