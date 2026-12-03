import type { ApiResult } from '@menu-labs/shared/api';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@menu-labs/shared/ui/components/alert-dialog';
import { Button } from '@menu-labs/shared/ui/components/button';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { failureText, type ApiFailure } from '@/forms/form-errors';

type KeepMenusQuestionProps = {
  title: string;
  question: string;
  /** "Keep their own" or "Keep". */
  keepLabel: string;
  /** "Take the area menu" or "Remove": both clear the tables' own menus. */
  clearLabel: string;
  /** Moves, keeping the tables' own menus or not; the answer of the last call. */
  answer: (keepOwnMenus: boolean) => Promise<ApiResult<unknown>>;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
};

/**
 * Asked once when tables with a menu of their own move — one table, or an area's tables
 * before it is deleted: keep their menus, or take the new area's (remove them, when it has
 * none) (SPEC-0003, FR3, FR8). Answering does the move.
 */
export function KeepMenusQuestion({
  title,
  question,
  keepLabel,
  clearLabel,
  answer,
  onClose,
  onSaved,
  onFailed,
}: KeepMenusQuestionProps) {
  const translate = useTranslations('tables');
  const translateCommon = useTranslations('common');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string>();

  async function send(keepOwnMenus: boolean) {
    setIsSending(true);
    setError(undefined);
    const result = await answer(keepOwnMenus);
    if (result.outcome === 'success') {
      onSaved();
      return;
    }
    setIsSending(false);
    setError(
      failureText(result, (key) =>
        translateCommon.has(key) ? translateCommon(key) : undefined,
      ),
    );
    onFailed(result);
  }

  return (
    <AlertDialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{question}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 sm:h-9">
            {translate('cancel')}
          </AlertDialogCancel>
          <Button
            variant="outline"
            className="h-11 sm:h-9"
            disabled={isSending}
            onClick={() => void send(false)}
          >
            {clearLabel}
          </Button>
          <Button
            className="h-11 sm:h-9"
            disabled={isSending}
            onClick={() => void send(true)}
          >
            {keepLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
