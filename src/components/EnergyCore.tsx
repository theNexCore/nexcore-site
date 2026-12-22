'use client';

import { useId, useState } from 'react';
import { cn } from '@/lib/cn';
import { coreStory } from '@/data/growth';

/**
 * The Energy Core, whole and spinning from the first paint.
 *
 * Twelve layers cut from nexcore-illustration.svg (same artwork). Each file is
 * one ring, centered on its own true middle, so it turns without wobbling, and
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
  [12, 105, -53], [11, 97.67, 89], [10, 92.67, -37], [9, 84.67, 67], [8, 80.67, -47], [7, 71.5, 29],
  [6, 67.83, -73], [5, 59.17, 23], [4, 55, -19], [3, 47.67, 31], [2, 39.17, -13], [1, 31.17, 0],
];

export function EnergyCore({ className }: { className?: string }) {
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
