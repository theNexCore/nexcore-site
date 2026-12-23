import type { Ink as InkData } from '@/lib/agreement';

/** A drawn or typed mark, shown the way it was made. */
export function Ink({ ink, className, label }: { ink: InkData; className?: string; label: string }) {
  return (
    <svg viewBox="0 0 600 200" role="img" aria-label={label} className={className}>
      {'typed' in ink ? <text x="300" y={ink.typed.length <= 6 ? 145 : 128} textAnchor="middle" fontSize={ink.typed.length <= 6 ? 150 : ink.typed.length <= 14 ? 118 : ink.typed.length <= 20 ? 88 : 56} fill="#012269" className="agr-script" textLength={ink.typed.length > 30 ? 560 : undefined}>{ink.typed}</text>
        : ink.strokes.map((s, i) => <polyline key={i} points={s.join(' ')} fill="none" stroke="#012269" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  );
}
