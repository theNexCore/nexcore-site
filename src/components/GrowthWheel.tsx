'use client';

import { useState } from 'react';
import { growthCycle } from '@/data/growth';
import { cn } from '@/lib/cn';

const C = 200, R = 150, GAP = 5;
const at = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)].map((n) => n.toFixed(2)).join(' '); };
const arc = (from: number, to: number) => (from < to ? `M ${at(from, R)} A ${R} ${R} 0 0 1 ${at(to, R)}` : `M ${at(from, R)} A ${R} ${R} 0 0 0 ${at(to, R)}`);

/** Start, Stabilize, Grow, Scale, going around. Point at one, or tap it, and the middle says what it means. */
export function GrowthWheel({ className }: { className?: string }) {
  const [on, setOn] = useState(0);
  const now = growthCycle[on]!;
  return (
    <div className={cn('relative mx-auto aspect-square w-full max-w-[500px]', className)}>
      <svg viewBox="0 0 400 400" aria-hidden="true" className="h-full w-full">
        {growthCycle.map((g, i) => {
          const a = i * 90 + GAP, b = (i + 1) * 90 - GAP, low = i === 1 || i === 2;
          return (
            <g key={g.step} onPointerEnter={() => setOn(i)} onClick={() => setOn(i)} className="cursor-pointer">
              <path d={arc(a, b)} fill="none" stroke={on === i ? '#fff' : '#2a55ad'} strokeWidth="66" className="transition-[stroke] duration-300" />
              {/* The words in the bottom half run the other way, so they read right side up. */}
              <path id={`wheel-${i}`} d={low ? arc(b, a) : arc(a, b)} fill="none" />
              <text dy={8} fontSize="25" fontWeight="600" fill={on === i ? '#012269' : '#fff'} className="font-sora transition-[fill] duration-300"><textPath href={`#wheel-${i}`} startOffset="50%" textAnchor="middle">{g.step}</textPath></text>
            </g>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center"><div aria-hidden="true" className="w-[47%] text-center"><p className="font-sora text-[23px] font-semibold leading-tight text-white sm:text-[29px]">{now.step}</p><p className="mt-1.5 text-[16px] leading-snug text-white sm:text-[18px]">{now.line}</p></div></div>
      <ol className="sr-only">{growthCycle.map((g) => <li key={g.step}>{g.step}: {g.line}</li>)}</ol>
    </div>
  );
}
