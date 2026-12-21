import { cn } from '@/lib/cn';
import { Container } from './Container';

type Tone = 'ink' | 'lift' | 'navy' | 'light';

const tones: Record<Tone, string> = {
  ink: 'bg-page text-body',
  lift: 'bg-panel text-body',
  navy: 'on-navy bg-page text-body',
  light: 'bg-wash text-body',
};

/**
 * Standard page section. Vertical rhythm follows the live site:
 * 96px desktop / 56px mobile.
 */
export function Section({
  id,
  tone = 'ink',
  width = 'wide',
  className,
  innerClassName,
  children,
}: {
  id?: string;
  tone?: Tone;
  width?: 'wide' | 'prose' | 'narrow' | 'tight';
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={cn(tones[tone], 'py-14 md:py-section', className)}>
      <Container width={width} className={innerClassName}>
        {children}
      </Container>
    </section>
  );
}

/** Eyebrow label above a section heading. Literal caps come from the caller. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn('mb-3 font-inter text-[17px] font-semibold text-[color:var(--accent)]', className)}>
      {children}
    </p>
  );
}
