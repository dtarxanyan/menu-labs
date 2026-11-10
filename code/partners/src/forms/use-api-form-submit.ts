import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import type { ApiResult } from '@/api/api-client';
import type { RedirectResponse } from '@/api/auth-api';
import { applyApiError } from './form-errors';
import { goToAddress } from './go-to-address';

/**
 * Sends a form to the API and acts on the answer the same way on every page: the browser
 * goes where the API said, or the API's errors show under the fields and above the
 * button (react-dev.md, Forms, Error Handling).
 */
export function useApiFormSubmit<FormValues extends FieldValues>(
  form: UseFormReturn<FormValues>,
  send: (values: FormValues) => Promise<ApiResult<RedirectResponse>>,
) {
  const translateCommon = useTranslations('common');
  const [commonError, setCommonError] = useState<string>();
  // Stays true once the API answered with where to go, so the form is not sent again
  // while the browser leaves for the restaurant's admin.
  const [isLeaving, setIsLeaving] = useState(false);

  async function submit(values: FormValues) {
    setCommonError(undefined);
    const result = await send(values);
    if (result.outcome === 'success') {
      setIsLeaving(true);
      goToAddress(result.data.redirectUrl);
      return;
    }
    setCommonError(
      applyApiError(form, result, (key) =>
        translateCommon.has(key) ? translateCommon(key) : undefined,
      ),
    );
  }

  return {
    submit,
    commonError,
    isSending: form.formState.isSubmitting || isLeaving,
  };
}
