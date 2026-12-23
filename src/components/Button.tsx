import Link from 'next/link';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'red';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  // Navy on white, white on navy: the surface decides (see globals.css).
  primary: 'bg-[var(--btn-bg)] text-[color:var(--btn-fg)] hover:opacity-90',
  secondary: 'bg-white text-navy hover:bg-surface',
  ghost: 'border-2 border-fg/70 text-fg hover:border-fg hover:bg-fg/5',
  red: 'bg-red text-white hover:bg-[#C9060F] hover:shadow-[0_10px_28px_-6px_rgba(226,7,19,0.7)]',
};

// Padding values lifted from the live site's button CSS.
const sizes: Record<Size, string> = {
  sm: 'min-h-[48px] px-[20px] py-[10px] text-[16px]',
  md: 'min-h-[48px] px-[24px] py-[11px] text-[16px]',
  lg: 'min-h-[54px] px-[30px] py-[14px] text-[17px]',
};

const base =
  'inline-flex text-center items-center justify-center gap-2 rounded-pill font-inter font-semibold ' +
  'transition duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60';

interface CommonProps {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
}

interface LinkProps extends CommonProps {
  href: string;
  /** Set for outbound links; adds target and rel automatically. */
  external?: boolean;
}

export function ButtonLink({
  href,
  external,
  variant = 'primary',
  size = 'md',
  className,
  children,
}: LinkProps) {
  const classes = cn(base, variants[variant], sizes[size], className);

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...rest
}: CommonProps & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} {...rest}>
      {children}
    </button>
  );
}
