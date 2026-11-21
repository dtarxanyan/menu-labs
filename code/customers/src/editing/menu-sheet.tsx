'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { EditSheet } from '@menu-labs/shared/ui/editing/edit-sheet';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { FieldErrorCode } from '@/forms/field-rules';
import type { Language } from '@/language/languages';
import { useSheetCalls } from './sheet-calls';
import { useSheetRecord } from './sheet-record';
import { TextsFields } from './texts-fields';
import {
  textChanges,
  textsSchema,
  textsValuesOf,
  type TextsValues,
} from './texts-schema';

/** Which menu the sheet edits: this page's, or a new one from the home page. */
export type MenuSheetTarget =
  { mode: 'edit'; menuId: string } | { mode: 'create' };

type MenuFormValues = { texts: TextsValues };

/**
 * A menu's sheet: its name and description in every language (SPEC-0002, FR3, FR8). A new
 * menu's address is made from its name, so the name says so; only what changed is sent
 * (react-dev.md, Forms).
 */
export function MenuSheet({
  target,
  restaurantLanguage,
  onClose,
  onSaved,
}: {
  target: MenuSheetTarget;
  restaurantLanguage: Language;
  onClose: () => void;
  onSaved: () => void;
}) {
  const translate = useTranslations('editing');
  const schema = useMemo(() => {
    const fieldErrorText = (code: FieldErrorCode) =>
      translate(`fieldErrors.${code}`);
    return z.object({
      texts: textsSchema(
        restaurantLanguage,
        { forCategoryOrDish: false },
        fieldErrorText,
      ),
    });
  }, [restaurantLanguage, translate]);
  const form = useForm<MenuFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { texts: textsValuesOf({}) },
  });
  const [saving, setSaving] = useState(false);
  const calls = useSheetCalls(form);
  const { commonError, clearCommonError, sentTextChanges } = calls;
  const { textsRead, recordToSave } = useSheetRecord({
    form,
    calls,
    resource: 'menus',
    existingId: target.mode === 'edit' ? target.menuId : null,
    restaurantLanguage,
  });

  const save = form.handleSubmit(async (values) => {
    if (!textsRead) {
      return;
    }
    setSaving(true);
    clearCommonError();
    const saved = await saveMenu(values);
    setSaving(false);
    if (saved) {
      onSaved();
    }
  });

  /** Every call "Save" needs, in turn; false at the first that fails. */
  async function saveMenu(values: MenuFormValues): Promise<boolean> {
    const menu = await recordToSave(values.texts, (api, firstTexts) =>
      api.staff.menus.create(firstTexts),
    );
    if (!menu) {
      return false;
    }
    return sentTextChanges(
      textChanges(menu.texts, values.texts, restaurantLanguage),
      {
        save: (api, language, texts) =>
          api.staff.menus.saveTexts(menu.id, language, texts),
        remove: (api, language) =>
          api.staff.menus.removeTexts(menu.id, language),
      },
    );
  }

  return (
    <EditSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={translate(
        target.mode === 'create' ? 'menuSheet.newTitle' : 'menuSheet.title',
      )}
      saveLabel={translate('sheet.save')}
      cancelLabel={translate('sheet.cancel')}
      onSave={() => void save()}
      saving={saving || !textsRead}
      error={commonError}
    >
      <TextsFields
        form={form}
        idPrefix="menu"
        restaurantLanguage={restaurantLanguage}
        labels={{
          name: translate('sheet.name'),
          description: translate('sheet.description'),
          nameLanguages: translate('sheet.nameLanguages'),
          descriptionLanguages: translate('sheet.descriptionLanguages'),
          // Only a new menu: an address once made does not change (SPEC-0002, FR3).
          nameHint:
            target.mode === 'create'
              ? translate('menuSheet.addressHint')
              : undefined,
        }}
        placeholders={{
          name: translate('menuSheet.namePlaceholder'),
          description: translate('menuSheet.descriptionPlaceholder'),
        }}
      />
    </EditSheet>
  );
}
