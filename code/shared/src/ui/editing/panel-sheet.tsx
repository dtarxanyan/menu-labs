'use client';

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@menu-labs/shared/ui/components/sheet';
import type { ReactNode } from 'react';

/**
 * A sheet from the bottom where each action is saved as it is taken — the order of a
 * menu's categories, picking a dish or a category already made — so it has nothing to
 * save: its title, what it
 * holds, and one button that closes it (ML-0020 planning, agreed on the mock-up).
 */
export function PanelSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  closeLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** One line under the title: what the sheet is about. */
  description?: string;
  children: ReactNode;
  closeLabel: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        {...(description ? {} : { 'aria-describedby': undefined })}
        className="mx-auto max-h-[calc(100dvh-40px)] max-w-[640px] gap-0 rounded-t-2xl p-0"
      >
        <div className="border-b px-4 pt-2 pb-2.5">
          <div
            aria-hidden="true"
            className="mx-auto mt-0.5 mb-2.5 h-1 w-9 rounded-full bg-border"
          />
          <SheetTitle className="text-lg">{title}</SheetTitle>
          {description && (
            <SheetDescription className="mt-1 text-[13px]">
              {description}
            </SheetDescription>
          )}
        </div>
        <div className="grid min-h-0 gap-3 overflow-y-auto px-4 py-3.5">
          {children}
        </div>
        <div className="flex border-t px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-[46px] flex-1 rounded-xl bg-primary font-semibold text-primary-foreground"
          >
            {closeLabel}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
