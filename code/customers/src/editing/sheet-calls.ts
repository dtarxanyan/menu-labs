'use client';

import type { ApiClient, ApiResult } from '@menu-labs/shared/api';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { useApiClient } from '@/api/api-client-context';
import type { Language } from '@/language/languages';
import { callOrSignIn } from './call-or-sign-in';
import type { textChanges } from './texts-schema';

/** Where an API field of one call shows in the form; null — nowhere, so the common error. */
export type FieldPathOf<Values extends FieldValues> = (
  apiField: string,
) => Path<Values> | null;

/**
 * The calls a sheet sends on "Save", one after another, each failure shown where it
 * belongs. A 401 has already sent the person to sign in, so it shows nothing.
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

  /** The page's text for a key of `editing`, or nothing when there is none. */
  const textOf = useCallback(
    (key: string): string | undefined =>
      translate.has(key as Parameters<typeof translate.has>[0])
        ? translate(key as Parameters<typeof translate>[0])
        : undefined,
    [translate],
  );

  /**
   * A failed call shown as `partners` shows one (react-dev.md, Forms): each field error
   * under its field, with the first of its codes we have a text for; above the buttons,
   * the API's `message` when we have a text for it (`menuAddressTaken`), else "Something
   * went wrong" whenever a field error could not be shown.
   */
  const showFailure = useCallback(
    (result: ApiResult<unknown>, fieldPathOf: FieldPathOf<Values>) => {
      if (result.outcome === 'success') {
        return;
      }
      if (result.outcome === 'networkFailure') {
        showCommonError();
        return;
      }
      if (result.statusCode === 401) {
        return;
      }
      let anyFieldErrorShown = false;
      let everyFieldErrorShown = true;
      for (const [apiField, codes] of Object.entries(result.fields ?? {})) {
        const path = fieldPathOf(apiField);
        const fieldErrorText = codes
          .map((code) => textOf(`fieldErrors.${code}`))
          .find((text) => text !== undefined);
        if (path && fieldErrorText) {
          form.setError(path, { type: 'server', message: fieldErrorText });
          anyFieldErrorShown = true;
        } else {
          everyFieldErrorShown = false;
        }
      }
      const messageText = result.message
        ? textOf(`commonErrors.${result.message}`)
        : undefined;
      if (messageText) {
        setCommonError(messageText);
      } else if (!(anyFieldErrorShown && everyFieldErrorShown)) {
        showCommonError();
      }
    },
    [form, showCommonError, textOf],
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
