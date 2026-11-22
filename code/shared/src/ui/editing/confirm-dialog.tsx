'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@menu-labs/shared/ui/components/alert-dialog';

/**
 * The question before a one-press action — "Hide «Tan» from guests?" — so nothing changes
 * by accident (SPEC-0002, FR38; react-dev.md). Only "Cancel" and Esc close it without the
 * action; a tap outside does nothing. The app decides when it shows and what follows.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  /** Names the item and the action. */
  title: string;
  /** One line: what will happen. */
  description: string;
  /** The action as a verb: "Hide". */
  confirmLabel: string;
  cancelLabel: string;
  /** Red, for an action that takes something away. */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={danger ? 'destructive' : 'default'}
            onClick={(event) => {
              // The dialog closes through the app's state, so closing does not read as
              // "Cancel" too.
              event.preventDefault();
              onConfirm();
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
