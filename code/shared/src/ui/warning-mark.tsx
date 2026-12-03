'use client';

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@menu-labs/shared/ui/components/popover';
import { TriangleAlert } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';

/**
 * A red triangle before something that will not work as it looks — a deleted or
 * unpublished menu on a table (ML-0029). Its text opens on a tap, a click or a key, and
 * on hover where there is a mouse: a phone has no hover, so a tooltip alone would never
 * open there. It only presents; the app gives both texts.
 */
export function WarningMark({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  const isMouseOver = useRef(false);

  function openOnMouse(isEntering: boolean) {
    return (event: PointerEvent) => {
      if (event.pointerType === 'mouse') {
        isMouseOver.current = isEntering;
        setOpen(isEntering);
      }
    };
  }

  // A mouse opens the text by hovering, so its click must not close it again under the
  // pointer; it closes when the mouse leaves, or with Esc.
  function changeOpen(isOpening: boolean) {
    if (!isOpening && isMouseOver.current) {
      return;
    }
    setOpen(isOpening);
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        aria-label={label}
        onPointerEnter={openOnMouse(true)}
        onPointerLeave={openOnMouse(false)}
        // The triangle is small; the padding gives a finger room to hit it.
        className="-m-2 inline-flex shrink-0 items-center justify-center rounded-md p-2 text-destructive outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <TriangleAlert aria-hidden="true" className="size-4" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        className="w-64 text-sm"
        // Opened by hover, it must not take the focus from where the person is.
        onOpenAutoFocus={(event) => event.preventDefault()}
        onEscapeKeyDown={() => setOpen(false)}
      >
        {text}
      </PopoverContent>
    </Popover>
  );
}
