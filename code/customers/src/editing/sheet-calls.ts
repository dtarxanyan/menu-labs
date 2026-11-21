'use client';

import type { ApiClient, ApiErrorCode, ApiResult } from '@menu-labs/shared/api';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { useApiClient } from '@/api/api-client-context';
import type { FieldErrorCode } from '@/forms/field-rules';
import type { Language } from '@/language/languages';
import { callOrSignIn } from './call-or-sign-in';
import type { textChanges } from './texts-schema';

// The API's errors with no field that have a text of their own; any other is "Something
// went wrong". A menu's address taken: two menus created at the same moment (ML-0015).
const commonErrorsWithText: ReadonlySet<ApiErrorCode> = new Set([
  'menuAddressTaken',
]);

/** Where an API field of one call shows in the form; null — nowhere, so the common error. */
export type FieldPathOf<Values extends FieldValues> = (
  apiField: string,
) => Path<Values> | null;

/**
 * The calls a sheet sends on "Save", one after another: each failure shown — every field
 * error under its field, else the common error above the buttons (react-dev.md, Forms).
 * A 401 has already sent the person to sign in, so it shows nothing.
 */
export function useSheetCalls<Values extends FieldValues>(
  form: UseFormReturn<Values>,
) {
  const translate = useTranslations('editing');
  const getApiClient = useApiClient();
  const [commonError, setCommonError] = useState<string>();

  const showCommonError = useCallback(
    () => setCommonError(translate('fieldErrors.somethingWentWrong')),
    [translate],
  );

  const showFailure = useCallback(
    (result: ApiResult<unknown>, fieldPathOf: FieldPathOf<Values>) => {
      if (result.outcome === 'error' && result.statusCode === 401) {
        return;
      }
      let anyFieldError = false;
      if (result.outcome === 'error') {
        for (const [apiField, codes] of Object.entries(result.fields ?? {})) {
          const path = fieldPathOf(apiField);
          if (path && codes[0]) {
            form.setError(path, {
              type: 'server',
              message: translate(`fieldErrors.${codes[0] as FieldErrorCode}`),
            });
            anyFieldError = true;
          }
        }
      }
      if (anyFieldError) {
        return;
      }
      if (
        result.outcome === 'error' &&
        result.message !== undefined &&
        commonErrorsWithText.has(result.message)
      ) {
        setCommonError(translate(`commonErrors.${result.message}`));
      } else {
        showCommonError();
      }
    },
    [form, showCommonError, translate],
  );

  /** One call sent: its answer when it went through; else its failure shown and null. */
  const sent = useCallback(
    async <Data>(
      call: (api: ApiClient) => Promise<ApiResult<Data>>,
      fieldPathOf: FieldPathOf<Values> = () => null,
    ): Promise<{ data: Data } | null> => {
      const result = await callOrSignIn(getApiClient(), call);
      if (result.outcome === 'success') {
        return { data: result.data };
      }
      showFailure(result, fieldPathOf);
      return null;
    },
    [getApiClient, showFailure],
  );

  /**
   * The texts that changed, a language at a time: each saved, then each emptied one
   * removed. False at the first that fails, its error under the field in its language.
   */
  const sentTextChanges = useCallback(
    async (
      changes: ReturnType<typeof textChanges>,
      calls: {
        save: (
          api: ApiClient,
          language: Language,
          texts: { name: string; description?: string },
        ) => Promise<ApiResult<undefined>>;
        remove: (
          api: ApiClient,
          language: Language,
        ) => Promise<ApiResult<undefined>>;
      },
    ): Promise<boolean> => {
      const textPathIn = (language: Language) => (apiField: string) =>
        apiField === 'name' || apiField === 'description'
          ? (`texts.${language}.${apiField}` as Path<Values>)
          : null;
      for (const { language, texts } of changes.save) {
        if (
          !(await sent(
            (api) => calls.save(api, language, texts),
            textPathIn(language),
          ))
        ) {
          return false;
        }
      }
      for (const language of changes.remove) {
        if (
          !(await sent(
            (api) => calls.remove(api, language),
            textPathIn(language),
          ))
        ) {
          return false;
        }
      }
      return true;
    },
    [sent],
  );

  return {
    commonError,
    clearCommonError: () => setCommonError(undefined),
    showCommonError,
    sent,
    sentTextChanges,
  };
}
