'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type {
  ImageProportion,
  LocalizedTexts,
  StaffMenuCategory,
  StaffMenuDish,
} from '@menu-labs/shared/api';
import { Input } from '@menu-labs/shared/ui/components/input';
import { EditSheet } from '@menu-labs/shared/ui/editing/edit-sheet';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useApiClient } from '@/api/api-client-context';
import { maximumPrice, type FieldErrorCode } from '@/forms/field-rules';
import type { Language } from '@/language/languages';
import { callOrSignIn } from './call-or-sign-in';
import { SheetPhotoField, useSheetPhoto } from './sheet-photo';
import { useSheetCalls } from './sheet-calls';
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
 * A dish's sheet: its photo, its name and description in every language, its price
 * (SPEC-0002, FR6–FR8, FR12). Only what changed is sent; the API's errors go under their fields
 * (react-dev.md, Forms; ML-0019 planning).
 */
export function DishSheet({
  target,
  restaurantLanguage,
  photoProportion,
  currencySign,
  onClose,
  onSaved,
}: {
  target: DishSheetTarget;
  restaurantLanguage: Language;
  /** The shape a photo of this kind is cut to (ADR-0024). */
  photoProportion: ImageProportion;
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
  const [savedTexts, setSavedTexts] = useState<LocalizedTexts | null>(
    target.mode === 'edit' ? null : {},
  );
  const [saving, setSaving] = useState(false);
  const photo = useSheetPhoto();
  // A dish created on an earlier "Save" whose later calls failed: never created twice.
  const createdDish = useRef<{
    id: string;
    texts: LocalizedTexts;
    price: number;
  } | null>(null);
  const {
    commonError,
    clearCommonError,
    showCommonError,
    sent,
    sentTextChanges,
  } = useSheetCalls(form);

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
        showCommonError();
      }
    });
  }, [form, getApiClient, showCommonError, target]);

  const pricePath = (apiField: string) =>
    apiField === 'price' ? ('price' as const) : null;

  const save = form.handleSubmit(async (values) => {
    if (savedTexts === null) {
      return;
    }
    setSaving(true);
    clearCommonError();
    const saved = await saveDish(values, savedTexts);
    setSaving(false);
    if (saved) {
      onSaved();
    }
  });

  /** Every call "Save" needs, in turn; false at the first that fails. */
  async function saveDish(
    values: DishFormValues,
    savedTexts: LocalizedTexts,
  ): Promise<boolean> {
    const price = Number(values.price.trim());
    if (target.mode === 'create' && createdDish.current === null) {
      const first = values.texts[restaurantLanguage];
      const name = first.name.trim();
      const description = first.description.trim();
      const created = await sent(
        (api) =>
          api.staff.dishes.create({
            name,
            ...(description === '' ? {} : { description }),
            price,
            categoryId: target.category.id,
          }),
        (apiField) =>
          apiField === 'name' || apiField === 'description'
            ? (`texts.${restaurantLanguage}.${apiField}` as const)
            : pricePath(apiField),
      );
      if (!created) {
        return false;
      }
      createdDish.current = {
        id: created.data.id,
        texts: {
          [restaurantLanguage]: { name, description: description || null },
        },
        price,
      };
    }
    const before =
      target.mode === 'edit'
        ? { id: target.dish.id, texts: savedTexts, price: target.dish.price }
        : createdDish.current;
    if (before === null) {
      return false;
    }
    const dishId = before.id;
    if (
      price !== before.price &&
      !(await sent(
        (api) => api.staff.dishes.setPrice(dishId, { price }),
        pricePath,
      ))
    ) {
      return false;
    }
    return (
      (await sentTextChanges(
        textChanges(before.texts, values.texts, restaurantLanguage),
        {
          save: (api, language, texts) =>
            api.staff.dishes.saveTexts(dishId, language, texts),
          remove: (api, language) =>
            api.staff.dishes.removeTexts(dishId, language),
        },
      )) &&
      (await photo.attach((api, imageId) =>
        api.staff.dishes.setImage(dishId, { imageId }),
      ))
    );
  }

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
      saving={saving || savedTexts === null || photo.uploading}
      error={commonError}
    >
      <SheetPhotoField
        photo={photo}
        storedAddress={
          target.mode === 'edit' ? (target.dish.image?.card ?? null) : null
        }
        aspectRatio={`${photoProportion.width} / ${photoProportion.height}`}
      />
      <TextsFields
        form={form}
        idPrefix="dish"
        restaurantLanguage={restaurantLanguage}
        labels={{
          name: translate('sheet.name'),
          description: translate('sheet.description'),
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
