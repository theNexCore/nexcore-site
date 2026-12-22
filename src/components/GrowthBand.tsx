import { growthCycle } from '@/data/growth';
import { cn } from '@/lib/cn';

/** Start, Stabilize, Grow, Scale. */
export function GrowthBand({ className }: { className?: string }) {
  return (
    <ol className={cn('hues grid gap-4 sm:grid-cols-2 lg:grid-cols-4', className)}>
      {growthCycle.map((g) => (
        <li key={g.step} className="lift-hover rounded-card p-7">
          <h3 className="text-[30px] leading-tight text-fg">{g.step}</h3>
          <p className="mt-2 text-[18px] leading-relaxed">{g.line}</p>
        </li>
      ))}
    </ol>
  );
}
