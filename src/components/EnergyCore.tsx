'use client';

import { useId, useState } from 'react';
import { cn } from '@/lib/cn';
import { coreStory } from '@/data/growth';

/**
 * The Energy Core, whole and spinning from the first paint.
 *
 * Twelve layers cut from nexcore-illustration.svg (same artwork). Each file is
 * one ring, centered on its own true middle and made truly round (the artwork's
 * rings were slightly oval, so spinning them opened and closed the gaps), and
 * sized so the space between every pair of rings is the same. Listed from the
 * outside in. Change `SPEED` to retune all of them at once: 2 is twice as fast.
 */
const SPEED = 1;

/**
 * [layer, width as a % of the Core, seconds per turn]. No two speeds match and
 * none is a simple multiple of another, so they never fall into step.
 * Neighbours turn opposite ways; negative is counterclockwise. 1 is the center.
 */
const RINGS: [layer: number, width: number, turn: number][] = [
  [12, 105, -53], [11, 97.45, 89], [10, 92.86, -37], [9, 85.46, 67], [8, 80.94, -47], [7, 71.26, 29],
  [6, 67.48, -73], [5, 58.98, 23], [4, 54.92, -19], [3, 47.51, 31], [2, 39.07, -13], [1, 31.17, 0],
];

/**
 * "Powering What's Next", from NexCorePowering.svg. That artboard is the rings' own artboard (1254 units)
 * stretched 184.62 to the left, with the rings' middle at (819.93, 632.47). One unit is 1/1200 of the Core's
 * width, the same as the outer ring, so it sits exactly where the brand lockup puts it at any size.
 */
const BADGE = { width: `${143862 / 1200}%`, left: `${50 - 81993 / 1200}%`, top: '50%', transform: `translateY(${-63247 / 1254}%)` };

export function EnergyCore({ className, badge }: { className?: string; badge?: boolean }) {
  const [about, setAbout] = useState(false);
  const aboutId = useId();

  return (
    <div
      className={cn('relative mx-auto', className)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setAbout(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setAbout(false)}
      onKeyDown={(e) => e.key === 'Escape' && setAbout(false)}
    >
      <div
        aria-hidden="true"
        className="absolute inset-[-7%] rounded-full bg-[radial-gradient(circle,rgba(39,170,226,0.18)_0%,rgba(39,170,226,0.08)_48%,transparent_70%)]"
      />
      <div
        role="img"
        aria-label="The NexCore Energy Core"
        className="relative grid aspect-[1234/1177] w-full grid-cols-[100%] grid-rows-[100%] place-items-center"
      >
        {RINGS.map(([n, width, turn]) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={n}
            src={`/logo/core/band-${String(n).padStart(2, '0')}.svg`}
            alt=""
            fetchPriority={n > 8 || n === 1 ? 'high' : 'auto'}
            className="core-ring col-start-1 row-start-1 aspect-square max-w-none will-change-transform"
            style={{
              width: `${width}%`,
              ...(turn ? { animationName: turn < 0 ? 'core-ccw' : 'core-cw', animationDuration: `${Math.abs(turn) / SPEED}s` } : { animation: 'core-pulse 4s ease-in-out infinite' }),
            }}
          />
        ))}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {badge && <img src="/logo/powering-whats-next.svg" alt="Powering What’s Next" width={1439} height={1254} fetchPriority="high" className="pointer-events-none absolute h-auto max-w-none" style={BADGE} />}
      {/* Hover with a mouse, tap on a phone, or Enter from the keyboard. */}
      <button
        type="button"
        aria-label="What is the Energy Core?"
        aria-expanded={about}
        aria-controls={aboutId}
        onPointerUp={(e) => e.pointerType !== 'mouse' && setAbout((v) => !v)}
        onClick={(e) => e.detail === 0 && setAbout((v) => !v)}
        onBlur={() => setAbout(false)}
        className="absolute inset-0 cursor-help rounded-full"
      />
      <div
        id={aboutId}
        data-core-about
        role="status"
        className={cn(
          'pointer-events-none on-light absolute left-1/2 top-1/2 z-20 w-[330px] -translate-x-1/2 -translate-y-1/2 rounded-card border border-line bg-white p-5 text-left shadow-xl transition-opacity duration-200 lg:w-[370px] lg:p-6',
          about ? 'opacity-100' : 'invisible opacity-0',
        )}
      >
        {about && (
          <>
            <p className="font-sora text-[21px] font-semibold text-fg">{coreStory.title}</p>
            <p className="mt-2 text-[17px] leading-relaxed text-body">{coreStory.body}</p>
            <p className="mt-3 font-sora text-[17px] font-semibold leading-relaxed text-red">
              {coreStory.levels.join(' → ')}
            </p>
            <p className="mt-2 text-[17px] leading-relaxed text-body">{coreStory.close}</p>
          </>
        )}
      </div>
    </div>
  );
}
