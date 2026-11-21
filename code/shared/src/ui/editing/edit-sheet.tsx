'use client';

import {
  Sheet,
  SheetContent,
  SheetTitle,
} from '@menu-labs/shared/ui/components/sheet';
import type { FormEvent, ReactNode } from 'react';

/**
 * The sheet an item is edited in, from the bottom: its title, its fields, and "Cancel"
 * and "Save" kept in view below them (ML-0019 planning). It only presents: the app's form
 * gives the fields and decides what saving does.
 */
export function EditSheet({
  open,
  onOpenChange,
  title,
  children,
  saveLabel,
  cancelLabel,
  onSave,
  saving,
  error,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  saveLabel: string;
  cancelLabel: string;
  onSave: () => void;
  /** While saving, "Save" waits, so nothing is sent twice. */
  saving: boolean;
  /** The common error above the buttons: one no field can show. */
  error?: string;
}) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        // No description: the title and the fields say it all.
        aria-describedby={undefined}
        className="mx-auto max-h-[calc(100dvh-40px)] max-w-[640px] gap-0 rounded-t-2xl p-0"
      >
        <form onSubmit={submit} className="flex min-h-0 flex-col" noValidate>
          <div className="border-b px-4 pt-2 pb-2.5">
            <div
              aria-hidden="true"
              className="mx-auto mt-0.5 mb-2.5 h-1 w-9 rounded-full bg-border"
            />
            <SheetTitle className="text-lg">{title}</SheetTitle>
          </div>
          <div className="grid min-h-0 gap-[18px] overflow-y-auto px-4 py-3.5">
            {children}
          </div>
          {error && (
            <p
              role="alert"
              className="border-t px-4 pt-3 text-sm font-medium text-destructive"
            >
              {error}
            </p>
          )}
          <div className="flex gap-2 border-t px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-[46px] flex-1 rounded-xl border font-semibold"
            >
              {cancelLabel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-[46px] flex-1 rounded-xl bg-primary font-semibold text-primary-foreground disabled:opacity-60"
            >
              {saveLabel}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
