import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import type { ApiResult } from '@menu-labs/shared/api';

/** A call that did not succeed. */
export type ApiFailure = Exclude<ApiResult<unknown>, { outcome: 'success' }>;

/** The text for a key of the common texts, or nothing when there is none. */
export type ErrorText = (key: string) => string | undefined;

export const somethingWentWrongKey = 'formErrors.somethingWentWrong';

/**
 * Every field error goes under its field; the common error, above the button, is the
 * API's `message` when we have a text for it — and "Something went wrong" when nothing
 * else could be shown (react-dev.md, Forms, Error Handling). Returns the common error.
 */
export function applyApiError<FormValues extends FieldValues>(
  form: UseFormReturn<FormValues>,
  failure: ApiFailure,
  errorText: ErrorText,
): string | undefined {
  if (failure.outcome === 'networkFailure') {
    return errorText(somethingWentWrongKey);
  }

  const formFieldNames = Object.keys(form.getValues());
  let everyFieldErrorShown = true;
  let anyFieldErrorShown = false;
  for (const [fieldName, codes] of Object.entries(failure.fields ?? {})) {
    // One message fits under a field; the first code we have a text for is shown.
    const fieldErrorText = codes
      .map((code) => errorText(`fieldErrors.${code}`))
      .find((text) => text !== undefined);
    if (fieldErrorText && formFieldNames.includes(fieldName)) {
      form.setError(fieldName as Path<FormValues>, {
        type: 'server',
        message: fieldErrorText,
      });
      anyFieldErrorShown = true;
    } else {
      everyFieldErrorShown = false;
    }
  }

  const messageText = failure.message
    ? errorText(`formErrors.${failure.message}`)
    : undefined;
  if (messageText) {
    return messageText;
  }
  if (anyFieldErrorShown && everyFieldErrorShown) {
    return undefined;
  }
  return errorText(somethingWentWrongKey);
}

/**
 * A failure with no form to show it in — a confirmation, a question: the API's message
 * when we have a text for it, else "Something went wrong".
 */
export function failureText(failure: ApiFailure, errorText: ErrorText): string {
  const messageText =
    failure.outcome === 'error' && failure.message
      ? errorText(`formErrors.${failure.message}`)
      : undefined;
  return messageText ?? errorText(somethingWentWrongKey) ?? '';
}
