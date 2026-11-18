'use client';

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@menu-labs/shared/ui/components/sheet';
import { Check, House, Menu } from 'lucide-react';

/**
 * The menus button and the sheet it opens from the bottom: the restaurant's menus — the
 * current one marked, each a link — and the way to the home page. Another menu in one tap
 * (ML-0018 planning).
 */
export function MenusSheet({
  label,
  menus,
  homeLink,
}: {
  /** "Menus": the button's and the sheet's name. */
  label: string;
  menus: { name: string; address: string; current: boolean }[];
  homeLink: { label: string; address: string };
}) {
  return (
    <Sheet>
      <SheetTrigger className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-background/80 pr-3.5 pl-3 text-sm font-medium shadow-lg backdrop-blur-md">
        <Menu aria-hidden="true" className="size-[18px]" />
        {label}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        // No description: the title and the links say it all.
        aria-describedby={undefined}
        className="mx-auto max-w-[640px] gap-0 rounded-t-2xl px-4 pt-2 pb-[calc(16px+env(safe-area-inset-bottom))]"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-1 mb-3 h-1 w-9 rounded-full bg-border"
        />
        <SheetTitle className="mx-1 mb-2 text-[13px] font-semibold tracking-wide text-muted-foreground">
          {label}
        </SheetTitle>
        <nav>
          {menus.map((menu) => (
            <a
              key={menu.address}
              href={menu.address}
              aria-current={menu.current ? 'page' : undefined}
              className="flex items-center justify-between gap-3 border-b px-1.5 py-3.5 text-[17px] font-medium aria-[current=page]:font-bold"
            >
              <span className="min-w-0">{menu.name}</span>
              {menu.current && (
                <Check aria-hidden="true" className="size-[18px] shrink-0" />
              )}
            </a>
          ))}
          <a
            href={homeLink.address}
            className="flex items-center gap-2 px-1.5 py-3.5 text-[15px] text-muted-foreground"
          >
            <House aria-hidden="true" className="size-[18px] shrink-0" />
            {homeLink.label}
          </a>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
