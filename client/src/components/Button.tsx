import type { ButtonHTMLAttributes } from 'react';

const looks = {
  primary: 'bg-black text-white hover:bg-neutral-700',
  secondary: 'border-2 border-black bg-white hover:bg-black hover:text-white',
  /** For use on black. */
  inverse: 'bg-white text-black hover:bg-neutral-300 focus-visible:outline-white',
  inverseQuiet: 'border-2 border-white text-white hover:bg-white hover:text-black focus-visible:outline-white',
  quiet: 'text-muted underline-offset-4 hover:text-black hover:underline',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  look?: keyof typeof looks;
  large?: boolean;
}

export function Button({ look = 'secondary', large = false, className = '', ...props }: Props) {
  return (
    <button
      type="button"
      className={`rounded-sm font-bold transition-colors disabled:pointer-events-none disabled:opacity-40 ${
        large ? 'min-h-16 px-4 py-3 text-lg text-balance sm:text-xl' : 'min-h-11 px-4 text-sm whitespace-nowrap'
      } ${looks[look]} ${className}`}
      {...props}
    />
  );
}
