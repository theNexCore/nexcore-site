'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';
import { coreStory } from '@/data/growth';

/**
 * The Energy Core, whole and spinning from the first paint.
 *
 * Twelve layers cut from nexcore-illustration.svg (same artwork, no redraw).
 * Directions follow the original RING_SPIN choreography; speeds are slowed for
 * a light page. Change `SPEED` to retune all of them at once: 2 is twice as
 * fast, 0.5 is half.
 */
const SPEED = 1;

/** Seconds per turn, rim (12) to core (1). Negative turns counterclockwise. */
const TURN: Record<number, number> = {
  12: -46, 11: 90, 10: -32, 9: -76, 8: 62, 7: 24, 6: -58, 5: -44, 4: 36, 3: 28, 2: -24,
};

export function EnergyCore({ className }: { className?: string }) {
  const [paused, setPaused] = useState(false);
  const [about, setAbout] = useState(false);

  return (
    <div
      className={cn('relative mx-auto', className)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setAbout(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setAbout(false)}
      onKeyDown={(e) => e.key === 'Escape' && setAbout(false)}
    >
      <div
        aria-hidden="true"
        className="absolute inset-[-7%] rounded-full bg-[radial-gradient(circle,rgba(39,170,226,0.20)_0%,rgba(39,170,226,0.09)_48%,transparent_70%)]"
      />
      <div
        role="img"
        aria-label="The NexCore Energy Core"
        className={cn('relative aspect-[1234/1177] w-full', paused && 'core-paused')}
      >
        {Array.from({ length: 12 }, (_, i) => 12 - i).map((n) => {
          const t = TURN[n];
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={n}
              src={`/logo/core/ring-${String(n).padStart(2, '0')}.svg`}
              alt=""
              fetchPriority={n > 8 || n === 1 ? 'high' : 'auto'}
              className="core-ring absolute inset-0 h-full w-full will-change-transform"
              style={
                n === 1
                  ? { animation: 'core-pulse 4s ease-in-out infinite' }
                  : {
                      animationName: t < 0 ? 'core-ccw' : 'core-cw',
                      animationDuration: `${Math.abs(t) / SPEED}s`,
                    }
              }
            />
          );
        })}
      </div>
      {/* Hover with a mouse, tap on a phone, or Enter from the keyboard. */}
      <button
        type="button"
        aria-label="What is the Energy Core?"
        aria-expanded={about}
        aria-controls="energy-core-about"
        onPointerUp={(e) => e.pointerType !== 'mouse' && setAbout((v) => !v)}
        onClick={(e) => e.detail === 0 && setAbout((v) => !v)}
        onBlur={() => setAbout(false)}
        className="absolute inset-0 cursor-help rounded-full"
      />
      <div
        id="energy-core-about"
        role="status"
        className={cn(
          'pointer-events-none absolute left-1/2 top-1/2 z-20 w-[330px] -translate-x-1/2 -translate-y-1/2 rounded-card border border-line bg-white p-5 text-left shadow-xl transition-opacity duration-200 lg:w-[370px] lg:p-6',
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
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? 'Play the Energy Core animation' : 'Pause the Energy Core animation'}
        className="absolute bottom-0 right-0 z-10 inline-flex h-12 w-12 items-center justify-center rounded-full text-soft hover:text-fg motion-reduce:hidden"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          {paused ? <path d="M3 1l10 6-10 6z" /> : <path d="M2 1h3.5v12H2zM8.5 1H12v12H8.5z" />}
        </svg>
      </button>
    </div>
  );
}
