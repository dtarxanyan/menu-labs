'use client';

import type {
  ApiClient,
  ApiResult,
  LocalizedTexts,
} from '@menu-labs/shared/api';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Path, UseFormReturn } from 'react-hook-form';
import { useApiClient } from '@/api/api-client-context';
import type { Language } from '@/language/languages';
import { callOrSignIn } from './call-or-sign-in';
import type { FieldPathOf, useSheetCalls } from './sheet-calls';
import { textsValuesOf, type TextsValues } from './texts-schema';

/** The records whose texts a sheet edits, as the SDK names them. */
type TextsResource = 'dishes' | 'categories' | 'menus';

/** A record "Save" writes to, with the texts it had before. */
export type SheetRecord = { id: string; texts: LocalizedTexts };

/**
 * The record a sheet edits. One there is: its texts in every language read first, for the
 * tabs. A new one: created on "Save" in the restaurant's language — once, so a "Save"
 * pressed again after a later call failed writes to it, never a second one (ML-0019).
 */
export function useSheetRecord<Values extends { texts: TextsValues }>({
  form,
  calls,
  resource,
  existingId,
  restaurantLanguage,
}: {
  form: UseFormReturn<Values>;
  calls: ReturnType<typeof useSheetCalls<Values>>;
  resource: TextsResource;
  /** The record there is; null for a new one. */
  existingId: string | null;
  restaurantLanguage: Language;
}) {
  const getApiClient = useApiClient();
  const { showCommonError, sent } = calls;
  const [savedTexts, setSavedTexts] = useState<LocalizedTexts | null>(
    existingId === null ? {} : null,
  );
  const created = useRef<SheetRecord | null>(null);

  useEffect(() => {
    if (existingId === null) {
      return;
    }
    void callOrSignIn(getApiClient(), (api) =>
      api.staff[resource].getTexts(existingId),
    ).then((result) => {
      if (result.outcome === 'success') {
        setSavedTexts(result.data.texts);
        form.reset({
          ...form.getValues(),
          texts: textsValuesOf(result.data.texts),
        });
      } else {
        showCommonError();
      }
    });
  }, [existingId, form, getApiClient, resource, showCommonError]);

  /**
   * The record to write to, created first when new — its failure shown under the fields
   * it names (`otherFieldPathOf` for any beside the texts), and null.
   */
  const recordToSave = useCallback(
    async (
      texts: TextsValues,
      create: (
        api: ApiClient,
        firstTexts: { name: string; description?: string },
      ) => Promise<ApiResult<{ id: string }>>,
      otherFieldPathOf: FieldPathOf<Values> = () => null,
    ): Promise<SheetRecord | null> => {
      if (existingId !== null) {
        return savedTexts === null
          ? null
          : { id: existingId, texts: savedTexts };
      }
      if (created.current) {
        return created.current;
      }
      const name = texts[restaurantLanguage].name.trim();
      const description = texts[restaurantLanguage].description.trim();
      const result = await sent(
        (api) =>
          create(api, description === '' ? { name } : { name, description }),
        (apiField) =>
          apiField === 'name' || apiField === 'description'
            ? (`texts.${restaurantLanguage}.${apiField}` as Path<Values>)
            : otherFieldPathOf(apiField),
      );
      if (!result) {
        return null;
      }
      created.current = {
        id: result.data.id,
        texts: {
          [restaurantLanguage]: { name, description: description || null },
        },
      };
      return created.current;
    },
    [existingId, restaurantLanguage, savedTexts, sent],
  );

  return { textsRead: savedTexts !== null, recordToSave };
}
