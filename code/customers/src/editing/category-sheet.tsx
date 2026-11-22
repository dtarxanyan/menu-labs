'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type {
  ImageProportion,
  StaffMenuCategory,
  TimeWindow,
} from '@menu-labs/shared/api';
import { EditSheet } from '@menu-labs/shared/ui/editing/edit-sheet';
import { SwitchField } from '@menu-labs/shared/ui/editing/switch-field';
import { TimeWindowField } from '@menu-labs/shared/ui/editing/time-window-field';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';
import {
  Controller,
  useForm,
  type FieldErrors,
  type Path,
} from 'react-hook-form';
import { z } from 'zod';
import type { FieldErrorCode } from '@/forms/field-rules';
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
import { sameTimeWindow, timeWindowSchema } from './time-window-schema';

/** Which category the sheet edits: one in this menu, or a new one at its end. */
export type CategorySheetTarget =
  { mode: 'edit'; category: StaffMenuCategory } | { mode: 'create' };

type CategoryFormValues = {
  texts: TextsValues;
  shown: boolean;
  timeWindow: TimeWindow | null;
  placeShown: boolean;
  placeTimeWindow: TimeWindow | null;
};

// The window a switch turned on starts from — the mock-up's breakfast.
const defaultWindow: TimeWindow = { startsAt: '08:00', endsAt: '12:00' };

// The action each setting needs (ADR-0022): a setting not allowed is not in the sheet.
const actionOfSetting = {
  shown: 'staffCategory.hide',
  timeWindow: 'staffCategory.setTimeWindow',
  placeShown: 'staffMenuCategory.hide',
  placeTimeWindow: 'staffMenuCategory.setTimeWindow',
} as const;

/** A window's error, whichever end it is at. */
function windowError(
  errors: FieldErrors<CategoryFormValues>,
  field: 'timeWindow' | 'placeTimeWindow',
): string | undefined {
  return (
    errors[field]?.endsAt?.message ??
    errors[field]?.startsAt?.message ??
    errors[field]?.message
  );
}

/**
 * A category's sheet: its photo, its texts in every language; everywhere — shown to guests, its time
 * window; in this menu only — shown here, its window here (SPEC-0002, FR9–FR12). Only
 * what changed is sent; the API's errors go under their fields (react-dev.md, Forms).
 */
export function CategorySheet({
  target,
  menuId,
  restaurantLanguage,
  photoProportion,
  allowed,
  onClose,
  onSaved,
  actions,
  back,
}: {
  target: CategorySheetTarget;
  menuId: string;
  restaurantLanguage: Language;
  /** The shape a photo of this kind is cut to (ADR-0024). */
  photoProportion: ImageProportion;
  allowed: ReadonlySet<string>;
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
      shown: z.boolean(),
      timeWindow: timeWindowSchema(fieldErrorText),
      placeShown: z.boolean(),
      placeTimeWindow: timeWindowSchema(fieldErrorText),
    });
  }, [restaurantLanguage, translate]);
  const settingsBefore =
    target.mode === 'edit'
      ? {
          shown: target.category.shown,
          timeWindow: target.category.timeWindow,
          placeShown: target.category.place.shown,
          placeTimeWindow: target.category.place.timeWindow,
        }
      : {
          shown: true,
          timeWindow: null,
          placeShown: true,
          placeTimeWindow: null,
        };
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { texts: textsValuesOf({}), ...settingsBefore },
  });
  const [saving, setSaving] = useState(false);
  const photo = useSheetPhoto();
  const calls = useSheetCalls(form);
  const { commonError, clearCommonError, sent, sentTextChanges } = calls;
  const { textsRead, recordToSave } = useSheetRecord({
    form,
    calls,
    resource: 'categories',
    existingId: target.mode === 'edit' ? target.category.id : null,
    restaurantLanguage,
  });

  const save = form.handleSubmit(async (values) => {
    if (!textsRead) {
      return;
    }
    setSaving(true);
    clearCommonError();
    const saved = await saveCategory(values);
    setSaving(false);
    if (saved) {
      onSaved();
    }
  });

  /** Every call "Save" needs, in turn; false at the first that fails. */
  async function saveCategory(values: CategoryFormValues): Promise<boolean> {
    const category = await recordToSave(values.texts, (api, firstTexts) =>
      api.staff.categories.create({ ...firstTexts, menuId }),
    );
    if (!category) {
      return false;
    }
    const categoryId = category.id;
    const textsSent = await sentTextChanges(
      textChanges(category.texts, values.texts, restaurantLanguage),
      {
        save: (api, language, texts) =>
          api.staff.categories.saveTexts(categoryId, language, texts),
        remove: (api, language) =>
          api.staff.categories.removeTexts(categoryId, language),
      },
    );
    if (!textsSent) {
      return false;
    }
    const windowPathIn =
      (field: 'timeWindow' | 'placeTimeWindow') => (apiField: string) =>
        apiField === 'startsAt' || apiField === 'endsAt'
          ? (`${field}.${apiField}` as Path<CategoryFormValues>)
          : null;
    const { timeWindow, placeTimeWindow } = values;
    if (
      values.shown !== settingsBefore.shown &&
      !(await sent((api) =>
        values.shown
          ? api.staff.categories.show(categoryId)
          : api.staff.categories.hide(categoryId),
      ))
    ) {
      return false;
    }
    if (
      !sameTimeWindow(timeWindow, settingsBefore.timeWindow) &&
      !(await sent(
        (api) =>
          timeWindow
            ? api.staff.categories.setTimeWindow(categoryId, timeWindow)
            : api.staff.categories.clearTimeWindow(categoryId),
        windowPathIn('timeWindow'),
      ))
    ) {
      return false;
    }
    if (
      values.placeShown !== settingsBefore.placeShown &&
      !(await sent((api) =>
        values.placeShown
          ? api.staff.menuCategories.show(menuId, categoryId)
          : api.staff.menuCategories.hide(menuId, categoryId),
      ))
    ) {
      return false;
    }
    if (
      !sameTimeWindow(placeTimeWindow, settingsBefore.placeTimeWindow) &&
      !(await sent(
        (api) =>
          placeTimeWindow
            ? api.staff.menuCategories.setTimeWindow(
                menuId,
                categoryId,
                placeTimeWindow,
              )
            : api.staff.menuCategories.clearTimeWindow(menuId, categoryId),
        windowPathIn('placeTimeWindow'),
      ))
    ) {
      return false;
    }
    return photo.attach((api, imageId) =>
      api.staff.categories.setImage(categoryId, { imageId }),
    );
  }

  const errors = form.formState.errors;
  const windowLabels = {
    startsAt: translate('categorySheet.startsAt'),
    endsAt: translate('categorySheet.endsAt'),
  };
  const everywhere = [
    allowed.has(actionOfSetting.shown) && (
      <Controller
        key="shown"
        control={form.control}
        name="shown"
        render={({ field }) => (
          <SwitchField
            label={translate('categorySheet.shown')}
            hint={translate('categorySheet.shownHint')}
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
    ),
    allowed.has(actionOfSetting.timeWindow) && (
      <Controller
        key="timeWindow"
        control={form.control}
        name="timeWindow"
        render={({ field }) => (
          <TimeWindowField
            label={translate('categorySheet.timeWindow')}
            allDayText={translate('categorySheet.allDay')}
            value={field.value}
            onChange={field.onChange}
            defaultWindow={defaultWindow}
            labels={windowLabels}
            hint={translate('categorySheet.timeWindowHint')}
            error={windowError(errors, 'timeWindow')}
          />
        )}
      />
    ),
  ].filter(Boolean);
  const inThisMenu = [
    allowed.has(actionOfSetting.placeShown) && (
      <Controller
        key="placeShown"
        control={form.control}
        name="placeShown"
        render={({ field }) => (
          <SwitchField
            label={translate('categorySheet.shownHere')}
            hint={translate('categorySheet.shownHereHint')}
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
    ),
    allowed.has(actionOfSetting.placeTimeWindow) && (
      <Controller
        key="placeTimeWindow"
        control={form.control}
        name="placeTimeWindow"
        render={({ field }) => (
          <TimeWindowField
            label={translate('categorySheet.timeWindowHere')}
            allDayText={translate('categorySheet.allDay')}
            value={field.value}
            onChange={field.onChange}
            defaultWindow={defaultWindow}
            labels={windowLabels}
            hint={translate('categorySheet.timeWindowHereHint')}
            error={windowError(errors, 'placeTimeWindow')}
          />
        )}
      />
    ),
  ].filter(Boolean);

  return (
    <EditSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={translate(
        target.mode === 'create'
          ? 'categorySheet.newTitle'
          : 'categorySheet.title',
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
          target.mode === 'edit' ? (target.category.image?.card ?? null) : null
        }
        aspectRatio={`${photoProportion.width} / ${photoProportion.height}`}
      />
      <TextsFields
        form={form}
        idPrefix="category"
        restaurantLanguage={restaurantLanguage}
        labels={{
          name: translate('sheet.name'),
          description: translate('sheet.description'),
          nameLanguages: translate('sheet.nameLanguages'),
          descriptionLanguages: translate('sheet.descriptionLanguages'),
        }}
        placeholders={{
          name: translate('categorySheet.namePlaceholder'),
          description: translate('categorySheet.descriptionPlaceholder'),
        }}
      />
      <SettingsGroup title={translate('categorySheet.everywhere')}>
        {everywhere}
      </SettingsGroup>
      <SettingsGroup title={translate('categorySheet.thisMenu')}>
        {inThisMenu}
      </SettingsGroup>
      {actions}
    </EditSheet>
  );
}

/** Settings under one title — none allowed, no group. */
function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode[];
}) {
  if (children.length === 0) {
    return null;
  }
  return (
    <fieldset className="grid gap-3.5 rounded-xl border px-3.5 pt-2 pb-3.5">
      <legend className="px-1 text-[13px] font-semibold text-muted-foreground uppercase">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}
