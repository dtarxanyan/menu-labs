import type { ApiErrorCode, ApiResult } from '@menu-labs/shared/api';
import { useState } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { applyApiError, type ApiFailure } from './form-errors';

type SubmitOptions<FormValues extends FieldValues> = {
  /** After the API took it: the admin stays, so the page closes the form and reads again. */
  onSaved: () => void;
  /** After any failure, once its errors show. */
  onFailed?: (failure: ApiFailure) => void;
  /**
   * An API `message` that is about one field — `areaNameTaken` — shown under that field
   * instead of above the button.
   */
  fieldOfMessage?: Partial<Record<ApiErrorCode, Path<FormValues>>>;
};

/**
 * Sends a form to the API and acts on the answer the same way in every admin form: on
 * success `onSaved`; else the errors under the fields and above the button (react-dev.md,
 * Forms, Error Handling). The admin's own: `partners`' leaves for an address instead.
 */
export function useApiFormSubmit<FormValues extends FieldValues>(
  form: UseFormReturn<FormValues>,
  send: (values: FormValues) => Promise<ApiResult<unknown>>,
  { onSaved, onFailed, fieldOfMessage }: SubmitOptions<FormValues>,
) {
  const translateCommon = useTranslations('common');
  const [commonError, setCommonError] = useState<string>();

  async function submit(values: FormValues) {
    setCommonError(undefined);
    const result = await send(values);
    if (result.outcome === 'success') {
      onSaved();
      return;
    }
    const field =
      result.outcome === 'error' && result.message
        ? fieldOfMessage?.[result.message]
        : undefined;
    if (field && result.outcome === 'error') {
      form.setError(field, {
        type: 'server',
        message: translateCommon(`formErrors.${result.message}`),
      });
    } else {
      setCommonError(
        applyApiError(form, result, (key) =>
          translateCommon.has(key) ? translateCommon(key) : undefined,
        ),
      );
    }
    onFailed?.(result);
  }

  return {
    submit,
    commonError,
    isSending: form.formState.isSubmitting,
  };
}
