'use client';

import { cn } from 'cn';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

// A fade this wide on each side that has more chips behind it.
const fadeWidth = '28px';

function scrollBehavior(): ScrollBehavior {
  return typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';
}

/** Where the category's cover — or its heading — starts. */
function startOf(categoryId: string): HTMLElement | null {
  return document.querySelector(
    `[data-category="${CSS.escape(categoryId)}"] [data-category-start]`,
  );
}

/**
 * The category bar sticks to the top: a chip scrolls its category up to touch the bar; the
 * category whose cover has reached the bar is marked; ‹ › and a fade on each side that
 * has more chips, none when all fit (ML-0018 planning).
 */
export function CategoryBar({
  categories,
  labels,
}: {
  categories: { id: string; name: string }[];
  labels: { categories: string; previous: string; next: string };
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLElement>(null);
  const [currentId, setCurrentId] = useState(categories[0]?.id);
  const [more, setMore] = useState({ left: false, right: false });

  const updateArrows = useCallback(() => {
    const chips = chipsRef.current;
    if (!chips) {
      return;
    }
    setMore({
      left: chips.scrollLeft > 2,
      right: chips.scrollLeft + chips.clientWidth < chips.scrollWidth - 2,
    });
  }, []);

  // The ids alone, so a new array of the same categories — every render of the page —
  // does not set the listeners again.
  const categoryIds = categories.map(({ id }) => id).join('\n');

  // The current category follows the page's scroll — and is found at once, for a page
  // opened or reloaded part way down.
  useEffect(() => {
    const ids = categoryIds.split('\n');
    let scheduled = false;
    const markCurrent = () => {
      scheduled = false;
      const line = (barRef.current?.getBoundingClientRect().bottom ?? 0) + 2;
      let current = ids[0];
      for (const id of ids) {
        const start = startOf(id);
        if (start && start.getBoundingClientRect().top <= line) {
          current = id;
        }
      }
      setCurrentId(current);
    };
    const schedule = () => {
      if (!scheduled) {
        scheduled = true;
        window.requestAnimationFrame(markCurrent);
      }
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', updateArrows);
    schedule();
    updateArrows();
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', updateArrows);
    };
  }, [categoryIds, updateArrows]);

  // The current chip is kept in view, in the middle of the bar.
  useEffect(() => {
    const chips = chipsRef.current;
    const chip = chips?.querySelector<HTMLElement>(
      `[data-chip="${CSS.escape(currentId ?? '')}"]`,
    );
    if (chips && chip) {
      chips.scrollTo?.({
        left: chip.offsetLeft - (chips.clientWidth - chip.offsetWidth) / 2,
        behavior: scrollBehavior(),
      });
    }
  }, [currentId]);

  const goToCategory = (categoryId: string) => {
    const bar = barRef.current;
    const start = startOf(categoryId);
    if (!bar || !start) {
      return;
    }
    // Once stuck, the bar covers its own height below its sticky top.
    const stuckBottom =
      (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight;
    window.scrollTo({
      top: window.scrollY + start.getBoundingClientRect().top - stuckBottom,
      behavior: scrollBehavior(),
    });
  };

  const scrollChips = (direction: 1 | -1) => {
    const chips = chipsRef.current;
    chips?.scrollBy({
      left: direction * chips.clientWidth * 0.7,
      behavior: scrollBehavior(),
    });
  };

  const fade =
    more.left && more.right
      ? `linear-gradient(to right, transparent, #000 ${fadeWidth}, #000 calc(100% - ${fadeWidth}), transparent)`
      : more.left
        ? `linear-gradient(to right, transparent, #000 ${fadeWidth})`
        : more.right
          ? `linear-gradient(to left, transparent, #000 ${fadeWidth})`
          : undefined;
  const overflows = more.left || more.right;
  const arrowClassName =
    'grid size-8 shrink-0 place-items-center rounded-full border bg-background transition-opacity disabled:opacity-30';

  return (
    <div
      ref={barRef}
      className="sticky top-0 z-10 -mx-4 mb-2 border-b bg-background/80 px-4 py-2 backdrop-blur-lg"
    >
      <div className="flex items-center gap-1">
        {overflows && (
          <button
            type="button"
            aria-label={labels.previous}
            disabled={!more.left}
            onClick={() => scrollChips(-1)}
            className={arrowClassName}
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
        )}
        <nav
          ref={chipsRef}
          aria-label={labels.categories}
          onScroll={updateArrows}
          // The mask only fades; its colour is never seen.
          style={{ maskImage: fade, WebkitMaskImage: fade }}
          className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((category) => (
            <a
              key={category.id}
              href={`#category-${category.id}`}
              data-chip={category.id}
              aria-current={category.id === currentId ? 'true' : undefined}
              onClick={(event) => {
                event.preventDefault();
                goToCategory(category.id);
              }}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-[7px] text-sm font-medium whitespace-nowrap transition-colors',
                category.id === currentId
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground',
              )}
            >
              {category.name}
            </a>
          ))}
        </nav>
        {overflows && (
          <button
            type="button"
            aria-label={labels.next}
            disabled={!more.right}
            onClick={() => scrollChips(1)}
            className={arrowClassName}
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
