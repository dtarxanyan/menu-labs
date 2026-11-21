'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { LocalizedTexts } from '@menu-labs/shared/api';
import { EditSheet } from '@menu-labs/shared/ui/editing/edit-sheet';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useApiClient } from '@/api/api-client-context';
import type { FieldErrorCode } from '@/forms/field-rules';
import type { Language } from '@/language/languages';
import { callOrSignIn } from './call-or-sign-in';
import { useSheetCalls } from './sheet-calls';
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
  const getApiClient = useApiClient();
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
  const [savedTexts, setSavedTexts] = useState<LocalizedTexts | null>(
    target.mode === 'edit' ? null : {},
  );
  const [saving, setSaving] = useState(false);
  // A menu created on an earlier "Save" whose later calls failed: never created twice.
  const createdMenu = useRef<{ id: string; texts: LocalizedTexts } | null>(
    null,
  );
  const {
    commonError,
    clearCommonError,
    showCommonError,
    sent,
    sentTextChanges,
  } = useSheetCalls(form);

  // A menu there is: every language read first, for its tabs.
  useEffect(() => {
    if (target.mode !== 'edit') {
      return;
    }
    void callOrSignIn(getApiClient(), (api) =>
      api.staff.menus.getTexts(target.menuId),
    ).then((result) => {
      if (result.outcome === 'success') {
        setSavedTexts(result.data.texts);
        form.reset({ texts: textsValuesOf(result.data.texts) });
      } else {
        showCommonError();
      }
    });
  }, [form, getApiClient, showCommonError, target]);

  const save = form.handleSubmit(async (values) => {
    if (savedTexts === null) {
      return;
    }
    setSaving(true);
    clearCommonError();
    const saved = await saveMenu(values, savedTexts);
    setSaving(false);
    if (saved) {
      onSaved();
    }
  });

  /** Every call "Save" needs, in turn; false at the first that fails. */
  async function saveMenu(
    values: MenuFormValues,
    savedTexts: LocalizedTexts,
  ): Promise<boolean> {
    if (target.mode === 'create' && createdMenu.current === null) {
      const first = values.texts[restaurantLanguage];
      const name = first.name.trim();
      const description = first.description.trim();
      const created = await sent(
        (api) =>
          api.staff.menus.create({
            name,
            ...(description === '' ? {} : { description }),
          }),
        (apiField) =>
          apiField === 'name' || apiField === 'description'
            ? (`texts.${restaurantLanguage}.${apiField}` as const)
            : null,
      );
      if (!created) {
        return false;
      }
      createdMenu.current = {
        id: created.data.id,
        texts: {
          [restaurantLanguage]: { name, description: description || null },
        },
      };
    }
    const before =
      target.mode === 'edit'
        ? { id: target.menuId, texts: savedTexts }
        : createdMenu.current;
    if (before === null) {
      return false;
    }
    const menuId = before.id;
    return sentTextChanges(
      textChanges(before.texts, values.texts, restaurantLanguage),
      {
        save: (api, language, texts) =>
          api.staff.menus.saveTexts(menuId, language, texts),
        remove: (api, language) =>
          api.staff.menus.removeTexts(menuId, language),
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
      saving={saving || savedTexts === null}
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
