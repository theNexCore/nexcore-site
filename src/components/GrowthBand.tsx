import { growthCycle } from '@/data/growth';
import { cn } from '@/lib/cn';

/** Start, Stabilize, Grow, Scale. */
export function GrowthBand({ className }: { className?: string }) {
  return (
    <ol className={cn('grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4', className)}>
      {growthCycle.map((g) => (
        <li key={g.step} className="border-t-[4px] border-navy pt-4">
          <h3 className="text-[25px] leading-tight text-fg">{g.step}</h3>
          <p className="mt-1.5 text-[17px] leading-relaxed">{g.line}</p>
        </li>
      ))}
    </ol>
  );
}
