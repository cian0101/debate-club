import type { ButtonHTMLAttributes } from 'react';

const looks = {
  primary: 'bg-ink text-white hover:bg-black',
  secondary: 'border border-ink/30 bg-white text-ink hover:border-ink',
  danger: 'border border-them/40 bg-white text-them hover:border-them hover:bg-them hover:text-white',
  inverse: 'border border-white/60 text-white hover:border-white hover:bg-white/10 focus-visible:outline-white',
  quiet: 'text-muted underline-offset-4 hover:text-ink hover:underline',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  look?: keyof typeof looks;
}

export function Button({ look = 'secondary', className = '', ...props }: Props) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-md px-4 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 ${looks[look]} ${className}`}
      {...props}
    />
  );
}
