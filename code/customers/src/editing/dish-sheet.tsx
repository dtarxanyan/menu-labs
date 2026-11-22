'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type {
  ImageProportion,
  StaffMenuCategory,
  StaffMenuDish,
} from '@menu-labs/shared/api';
import { Input } from '@menu-labs/shared/ui/components/input';
import { EditSheet } from '@menu-labs/shared/ui/editing/edit-sheet';
import { useTranslations } from 'next-intl';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { maximumPrice, type FieldErrorCode } from '@/forms/field-rules';
import type { Language } from '@/language/languages';
import { SheetPhotoField, useSheetPhoto } from './sheet-photo';
import { useSheetCalls } from './sheet-calls';
import { useSheetRecord } from './sheet-record';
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
  actions,
  back,
}: {
  target: DishSheetTarget;
  restaurantLanguage: Language;
  /** The shape a photo of this kind is cut to (ADR-0024). */
  photoProportion: ImageProportion;
  currencySign: string;
  onClose: () => void;
  onSaved: () => void;
  /** At the sheet's bottom: taking the item out of here (ML-0020). */
  actions?: ReactNode;
  /** "← Back" to the pick sheet a new one was chosen in (ML-0020). */
  back?: { label: string; onClick: () => void };
}) {
  const translate = useTranslations('editing');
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
  const [saving, setSaving] = useState(false);
  const photo = useSheetPhoto();
  const calls = useSheetCalls(form);
  const { commonError, clearCommonError, sentTextChanges, sent } = calls;
  const { textsRead, recordToSave } = useSheetRecord({
    form,
    calls,
    resource: 'dishes',
    existingId: target.mode === 'edit' ? target.dish.id : null,
    restaurantLanguage,
  });
  // The price a new dish was created with, to tell whether it changed since.
  const priceAtCreation = useRef<number | null>(null);

  const pricePath = (apiField: string) =>
    apiField === 'price' ? ('price' as const) : null;

  const save = form.handleSubmit(async (values) => {
    if (!textsRead) {
      return;
    }
    setSaving(true);
    clearCommonError();
    const saved = await saveDish(values);
    setSaving(false);
    if (saved) {
      onSaved();
    }
  });

  /** Every call "Save" needs, in turn; false at the first that fails. */
  async function saveDish(values: DishFormValues): Promise<boolean> {
    const price = Number(values.price.trim());
    const dish = await recordToSave(
      values.texts,
      (api, firstTexts) => {
        priceAtCreation.current = price;
        // Only a new dish is created, always at the end of its category.
        return api.staff.dishes.create({
          ...firstTexts,
          price,
          categoryId: target.mode === 'create' ? target.category.id : undefined,
        });
      },
      pricePath,
    );
    if (!dish) {
      return false;
    }
    const priceBefore =
      target.mode === 'edit' ? target.dish.price : priceAtCreation.current;
    if (
      price !== priceBefore &&
      !(await sent(
        (api) => api.staff.dishes.setPrice(dish.id, { price }),
        pricePath,
      ))
    ) {
      return false;
    }
    return (
      (await sentTextChanges(
        textChanges(dish.texts, values.texts, restaurantLanguage),
        {
          save: (api, language, texts) =>
            api.staff.dishes.saveTexts(dish.id, language, texts),
          remove: (api, language) =>
            api.staff.dishes.removeTexts(dish.id, language),
        },
      )) &&
      (await photo.attach((api, imageId) =>
        api.staff.dishes.setImage(dish.id, { imageId }),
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
      saving={saving || !textsRead || photo.uploading}
      error={commonError}
      back={back}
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
      {actions}
    </EditSheet>
  );
}
