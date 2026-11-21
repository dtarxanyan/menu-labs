'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type {
  ApiResult,
  StaffMenuCategory,
  StaffMenuDish,
} from '@menu-labs/shared/api';
import { Input } from '@menu-labs/shared/ui/components/input';
import { EditSheet } from '@menu-labs/shared/ui/editing/edit-sheet';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { useForm, type Path } from 'react-hook-form';
import { z } from 'zod';
import { useApiClient } from '@/api/api-client-context';
import { maximumPrice, type FieldErrorCode } from '@/forms/field-rules';
import type { Language } from '@/language/languages';
import { callOrSignIn } from './call-or-sign-in';
import { TextsFields } from './texts-fields';
import {
  textChanges,
  textsSchema,
  textsValuesOf,
  type TextsValues,
} from './texts-schema';

/** Which dish the sheet edits: one there is, or a new one at the end of a category. */
export type DishSheetTarget =
  | { mode: 'edit'; dish: StaffMenuDish }
  | { mode: 'create'; category: StaffMenuCategory };

type DishFormValues = { texts: TextsValues; price: string };

/**
 * A dish's sheet: its name and description in every language, its price (SPEC-0002,
 * FR6–FR8). Only what changed is sent; the API's errors go under their fields
 * (react-dev.md, Forms; ML-0019 planning).
 */
export function DishSheet({
  target,
  restaurantLanguage,
  currencySign,
  onClose,
  onSaved,
}: {
  target: DishSheetTarget;
  restaurantLanguage: Language;
  currencySign: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const translate = useTranslations('editing');
  const getApiClient = useApiClient();
  const schema = useMemo(() => {
    const fieldErrorText = (code: FieldErrorCode) =>
      translate(`fieldErrors.${code}`);
    return z.object({
      texts: textsSchema(
        restaurantLanguage,
        { forCategoryOrDish: true },
        fieldErrorText,
      ),
      price: z
        .string()
        .trim()
        .min(1, { error: fieldErrorText('required') })
        .regex(/^\d+$/, { error: fieldErrorText('isInt') })
        .refine((price) => Number(price) <= maximumPrice, {
          error: fieldErrorText('max'),
        }),
    });
  }, [restaurantLanguage, translate]);
  const form = useForm<DishFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      texts: textsValuesOf({}),
      price: target.mode === 'edit' ? String(target.dish.price) : '',
    },
  });
  const [savedTexts, setSavedTexts] = useState(
    target.mode === 'edit' ? null : {},
  );
  const [saving, setSaving] = useState(false);
  const [commonError, setCommonError] = useState<string>();

  // A dish there is: every language read first, for its tabs.
  useEffect(() => {
    if (target.mode !== 'edit') {
      return;
    }
    void callOrSignIn(getApiClient(), (api) =>
      api.staff.dishes.getTexts(target.dish.id),
    ).then((result) => {
      if (result.outcome === 'success') {
        setSavedTexts(result.data.texts);
        form.reset({
          texts: textsValuesOf(result.data.texts),
          price: String(target.dish.price),
        });
      } else {
        setCommonError(translate('fieldErrors.somethingWentWrong'));
      }
    });
  }, [form, getApiClient, target, translate]);

  /**
   * A call that failed: each field error under its field — a text's in the language it
   * was sent in — else the common error. A 401 has already sent the person to sign in.
   */
  const showFailure = (
    result: ApiResult<unknown>,
    fieldsAt: { language?: Language },
  ) => {
    if (result.outcome === 'error' && result.statusCode === 401) {
      return;
    }
    let anyFieldError = false;
    if (result.outcome === 'error') {
      for (const [field, codes] of Object.entries(result.fields ?? {})) {
        const path =
          field === 'price'
            ? 'price'
            : fieldsAt.language && (field === 'name' || field === 'description')
              ? `texts.${fieldsAt.language}.${field}`
              : null;
        if (path && codes[0]) {
          form.setError(path as Path<DishFormValues>, {
            type: 'server',
            message: translate(`fieldErrors.${codes[0] as FieldErrorCode}`),
          });
          anyFieldError = true;
        }
      }
    }
    if (!anyFieldError) {
      setCommonError(translate('fieldErrors.somethingWentWrong'));
    }
  };

  /** One call: true when it went through; else its failure is shown and false. */
  const sent = async (
    call: Parameters<typeof callOrSignIn<unknown>>[1],
    fieldsAt: { language?: Language },
  ): Promise<boolean> => {
    const result = await callOrSignIn(getApiClient(), call);
    if (result.outcome === 'success') {
      return true;
    }
    showFailure(result, fieldsAt);
    return false;
  };

  const save = form.handleSubmit(async (values) => {
    if (savedTexts === null) {
      return;
    }
    setSaving(true);
    setCommonError(undefined);
    const price = Number(values.price.trim());
    let dishId: string;
    let saved = savedTexts;
    if (target.mode === 'create') {
      const first = values.texts[restaurantLanguage];
      const description = first.description.trim();
      const created = await callOrSignIn(getApiClient(), (api) =>
        api.staff.dishes.create({
          name: first.name.trim(),
          ...(description === '' ? {} : { description }),
          price,
          categoryId: target.category.id,
        }),
      );
      if (created.outcome !== 'success') {
        showFailure(created, { language: restaurantLanguage });
        setSaving(false);
        return;
      }
      dishId = created.data.id;
      saved = {
        [restaurantLanguage]: {
          name: first.name.trim(),
          description: description || null,
        },
      };
    } else {
      dishId = target.dish.id;
      if (price !== target.dish.price) {
        const priceSet = await sent(
          (api) => api.staff.dishes.setPrice(dishId, { price }),
          {},
        );
        if (!priceSet) {
          setSaving(false);
          return;
        }
      }
    }
    const changes = textChanges(saved, values.texts, restaurantLanguage);
    for (const { language, texts } of changes.save) {
      if (
        !(await sent(
          (api) => api.staff.dishes.saveTexts(dishId, language, texts),
          { language },
        ))
      ) {
        setSaving(false);
        return;
      }
    }
    for (const language of changes.remove) {
      if (
        !(await sent((api) => api.staff.dishes.removeTexts(dishId, language), {
          language,
        }))
      ) {
        setSaving(false);
        return;
      }
    }
    setSaving(false);
    onSaved();
  });

  return (
    <EditSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={translate(
        target.mode === 'create' ? 'dishSheet.newTitle' : 'dishSheet.title',
      )}
      saveLabel={translate('sheet.save')}
      cancelLabel={translate('sheet.cancel')}
      onSave={() => void save()}
      saving={saving || savedTexts === null}
      error={commonError}
    >
      <TextsFields
        form={form}
        idPrefix="dish"
        restaurantLanguage={restaurantLanguage}
        labels={{
          name: translate('dishSheet.name'),
          description: translate('dishSheet.description'),
          nameLanguages: translate('sheet.nameLanguages'),
          descriptionLanguages: translate('sheet.descriptionLanguages'),
          descriptionHint: translate('dishSheet.descriptionHint'),
        }}
        placeholders={{
          name: translate('dishSheet.namePlaceholder'),
          description: translate('dishSheet.descriptionPlaceholder'),
        }}
      />
      <div className="grid gap-1.5">
        <label htmlFor="dish-price" className="text-sm font-semibold">
          {translate('dishSheet.price')}
        </label>
        <div className="relative">
          <Input
            id="dish-price"
            inputMode="numeric"
            placeholder={translate('dishSheet.pricePlaceholder')}
            className="pr-9"
            {...form.register('price')}
          />
          <span className="absolute top-1/2 right-3 -translate-y-1/2 font-semibold text-muted-foreground">
            {currencySign}
          </span>
        </div>
        {form.formState.errors.price && (
          <span
            role="alert"
            className="text-[13px] font-medium text-destructive"
          >
            {form.formState.errors.price.message}
          </span>
        )}
      </div>
    </EditSheet>
  );
}
