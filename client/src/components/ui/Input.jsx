import { forwardRef } from 'react';

const Input = forwardRef(function Input(
  {
    label,
    error,
    helper,
    rightSlot,
    className = '',
    id,
    ...props
  },
  ref
) {
  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-bold text-[#111111]"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={id}
          className={`min-h-[46px] w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#8A8A85] transition-colors focus:border-[#111111] focus:outline-none ${
            error ? 'border-[#111111] bg-[#FFF8DB]' : 'border-[#E4E4DF]'
          } ${rightSlot ? 'pr-11' : ''} ${className}`}
          {...props}
        />
        {rightSlot && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
            {rightSlot}
          </div>
        )}
      </div>
      {error ? (
        <p className="text-xs font-bold text-[#111111]">{error}</p>
      ) : helper ? (
        <p className="text-xs text-[#666666]">{helper}</p>
      ) : null}
    </div>
  );
});

export default Input;
