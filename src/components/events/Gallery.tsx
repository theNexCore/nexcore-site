'use client';

import { useState } from 'react';
import Image from 'next/image';
import type { Photo } from '@/lib/facebook';
import { Lightbox } from '@/components/Lightbox';

/**
 * Event photo grid. Viewer logic lives in the shared Lightbox, which the
 * office and space room galleries use too.
 */
export function Gallery({ images }: { images: Photo[] }) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <>
      <ul className="columns-2 gap-3 sm:gap-4 lg:columns-3">
        {images.map(({ src, width, height }, i) => (
          <li key={src} className="mb-3 break-inside-avoid sm:mb-4">
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open photo ${i + 1} of ${images.length}`}
              className="block w-full overflow-hidden rounded-card lift-hover"
            >
              <Image
                src={src}
                alt=""
                width={width} height={height}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 420px"
                className="h-auto w-full"
              />
            </button>
          </li>
        ))}
      </ul>

      <Lightbox
        images={images.map((i) => i.src)}
        open={open}
        onClose={() => setOpen(null)}
        onNavigate={setOpen}
        label="NexCore event"
      />
    </>
  );
}
