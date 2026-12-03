import { Button } from '@menu-labs/shared/ui/components/button';
import { useTranslations } from 'use-intl';

/**
 * A form's common error, then "Cancel" and its action — full width and stacked on a phone,
 * the action on top.
 */
export function FormButtons({
  commonError,
  submitLabel,
  submitVariant = 'default',
  isSending,
  onCancel,
}: {
  commonError?: string;
  submitLabel: string;
  /** Red when the action takes something away. */
  submitVariant?: 'default' | 'destructive';
  isSending: boolean;
  onCancel: () => void;
}) {
  const translate = useTranslations('tables');
  return (
    <div className="flex flex-col gap-3 max-sm:mt-auto">
      {commonError && (
        <p role="alert" className="text-sm text-destructive">
          {commonError}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="h-11 sm:h-9"
          onClick={onCancel}
        >
          {translate('cancel')}
        </Button>
        <Button
          type="submit"
          variant={submitVariant}
          className="h-11 sm:h-9"
          disabled={isSending}
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
