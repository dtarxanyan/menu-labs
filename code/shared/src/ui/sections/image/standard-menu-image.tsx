'use client';

import { cn } from 'cn';
import { useEffect, useRef, type RefObject } from 'react';
import type { MenuImageProps } from '@menu-labs/shared/ui/sections/image/menu-image';

// Every moving photo on the page, by its frame: one scroll listener moves them all.
const movingImages = new Map<HTMLElement, HTMLImageElement>();
let moveScheduled = false;

// How far the picture drifts inside its frame, in % of its height, and how much closer it
// comes at the middle of the screen — soft, as agreed on the mock-up (ML-0018 planning).
const parallaxShift = 6;
const baseZoom = 1.08;
const middleZoom = 0.04;

function moveImages(): void {
  moveScheduled = false;
  const viewportHeight = window.innerHeight;
  for (const [frame, image] of movingImages) {
    const box = frame.getBoundingClientRect();
    if (box.bottom < -100 || box.top > viewportHeight + 100) {
      continue;
    }
    // -1 when the frame's middle is at the bottom edge of the screen, 1 at the top.
    const progress = Math.max(
      -1,
      Math.min(
        1,
        (viewportHeight / 2 - (box.top + box.height / 2)) /
          (viewportHeight / 2 + box.height / 2),
      ),
    );
    const zoom = baseZoom + middleZoom * (1 - Math.abs(progress));
    image.style.transform = `translate3d(0, ${(progress * parallaxShift).toFixed(2)}%, 0) scale(${zoom.toFixed(4)})`;
  }
}

function scheduleMove(): void {
  if (!moveScheduled) {
    moveScheduled = true;
    window.requestAnimationFrame(moveImages);
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Moves the picture inside its frame as the page scrolls — slower than the page, and a
 * little closer at the middle of the screen. Still under the phone's "reduce motion".
 */
function useImageMotion(
  frameRef: RefObject<HTMLElement | null>,
  imageRef: RefObject<HTMLImageElement | null>,
  moving: boolean,
): void {
  useEffect(() => {
    const frame = frameRef.current;
    const image = imageRef.current;
    if (!moving || !frame || !image || prefersReducedMotion()) {
      return;
    }
    if (movingImages.size === 0) {
      window.addEventListener('scroll', scheduleMove, { passive: true });
      window.addEventListener('resize', scheduleMove);
    }
    movingImages.set(frame, image);
    scheduleMove();
    return () => {
      movingImages.delete(frame);
      image.style.transform = '';
      if (movingImages.size === 0) {
        window.removeEventListener('scroll', scheduleMove);
        window.removeEventListener('resize', scheduleMove);
      }
    };
  }, [frameRef, imageRef, moving]);
}

/**
 * The photo fills its frame, which the caller sizes. Moving, the picture is taller than
 * the frame — room to drift — and breathes slowly; still, it is simply cut to fit.
 */
export function StandardMenuImage({
  address,
  width,
  height,
  alt,
  moving,
}: MenuImageProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  useImageMotion(frameRef, imageRef, moving);

  return (
    <div ref={frameRef} className="relative size-full overflow-hidden bg-muted">
      <div
        className={cn(
          'absolute inset-0',
          moving && 'motion-safe:animate-breathe',
        )}
      >
        <img
          ref={imageRef}
          src={address}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          className={cn(
            'object-cover',
            moving
              ? 'absolute top-[-25%] left-0 h-[150%] w-full max-w-none will-change-transform'
              : 'size-full',
          )}
        />
      </div>
    </div>
  );
}
