import { growthCycle } from '@/data/growth';
import { cn } from '@/lib/cn';

/** Start, Stabilize, Grow, Scale. */
export function GrowthBand({ className }: { className?: string }) {
  return (
    <ol className={cn('grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4', className)}>
      {growthCycle.map((g, i) => (
        <li key={g.step} className="border-t-4 border-sky pt-4" style={{ borderColor: ['#27AAE2', '#1B7FC4', '#0F54A0', '#E20713'][i] }}>
          <h3 className="font-sora text-[26px] leading-tight text-fg">{g.step}</h3>
          <p className="mt-2 text-[17px] leading-relaxed">{g.line}</p>
        </li>
      ))}
    </ol>
  );
}
