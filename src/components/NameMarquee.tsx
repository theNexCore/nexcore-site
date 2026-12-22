import { cn } from '@/lib/cn';

const hue = ['hue-navy', 'hue-royal', 'hue-red', 'hue-blue'];

/** Two rows of names sliding past each other. Hover to stop them. */
export function NameMarquee({ names }: { names: string[] }) {
  const half = Math.ceil(names.length / 2);
  return (
    <div className="marquee-wrap space-y-4 overflow-hidden py-2">
      {[names.slice(0, half), names.slice(half)].map((row, r) => (
        <div key={r} className={cn('marquee flex w-max', r === 1 && 'marquee-back')}>
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0">
              {[...row, ...row].map((n, i) => (
                <li
                  key={`${n}${i}`}
                  aria-hidden={i >= row.length}
                  className={cn('hue mr-4 whitespace-nowrap rounded-pill px-7 py-4 font-sora text-[20px] font-semibold', hue[(i + r) % 4])}
                >
                  {n}
                </li>
              ))}
            </ul>
          ))}
        </div>
      ))}
    </div>
  );
}
