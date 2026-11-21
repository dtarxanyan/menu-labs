'use client';

import { Input } from '@menu-labs/shared/ui/components/input';
import { Textarea } from '@menu-labs/shared/ui/components/textarea';
import { LanguageTabsField } from '@menu-labs/shared/ui/editing/language-tabs-field';
import { useEffect, useState } from 'react';
import type { FieldErrors, Path, UseFormReturn } from 'react-hook-form';
import { languages, type Language } from '@/language/languages';
import type { TextsValues } from './texts-schema';

const languageShortNames: Record<Language, string> = {
  hy: 'ՀԱՅ',
  en: 'EN',
  ru: 'RU',
};

type WithTexts = { texts: TextsValues };

/** The tab to show: this one if it holds an error or none does, else the first that does. */
function towardError(current: Language, errorLanguages: string): Language {
  const languagesInError = errorLanguages.split(' ').filter(Boolean);
  return languagesInError.length === 0 || languagesInError.includes(current)
    ? current
    : (languagesInError[0] as Language);
}

/** The languages of one field that hold an error. */
function languagesWithError(
  errors: FieldErrors<WithTexts>,
  field: 'name' | 'description',
): Language[] {
  return languages.filter((language) => errors.texts?.[language]?.[field]);
}

/**
 * A name and a description, each with its own language tabs, opening in the restaurant's
 * language — never the page's (SPEC-0002, FR8). A field whose error is in another language
 * turns to it, so the error is seen.
 */
export function TextsFields<Values extends WithTexts>({
  form,
  idPrefix,
  restaurantLanguage,
  labels,
  placeholders,
}: {
  form: UseFormReturn<Values>;
  idPrefix: string;
  restaurantLanguage: Language;
  labels: {
    name: string;
    description: string;
    nameLanguages: string;
    descriptionLanguages: string;
    nameHint?: string;
    descriptionHint?: string;
  };
  placeholders: { name: string; description: string };
}) {
  const [nameLanguage, setNameLanguage] =
    useState<Language>(restaurantLanguage);
  const [descriptionLanguage, setDescriptionLanguage] =
    useState<Language>(restaurantLanguage);
  const errors = form.formState.errors as FieldErrors<WithTexts>;
  const texts = (form.watch as (name: 'texts') => TextsValues)('texts');

  // A field turns to a language with an error when the errors change or "Save" is
  // pressed again — never when the person turns to another tab, so every tab can be
  // looked at while an error is open.
  const nameErrorLanguages = languagesWithError(errors, 'name').join(' ');
  const descriptionErrorLanguages = languagesWithError(
    errors,
    'description',
  ).join(' ');
  const submitCount = form.formState.submitCount;
  useEffect(() => {
    setNameLanguage((current) => towardError(current, nameErrorLanguages));
  }, [nameErrorLanguages, submitCount]);
  useEffect(() => {
    setDescriptionLanguage((current) =>
      towardError(current, descriptionErrorLanguages),
    );
  }, [descriptionErrorLanguages, submitCount]);

  const tabsOf = (field: 'name' | 'description') =>
    languages.map((code) => ({
      code,
      short: languageShortNames[code],
      filled: (texts?.[code]?.[field] ?? '').trim() !== '',
    }));
  const pathOf = (language: Language, field: 'name' | 'description') =>
    `texts.${language}.${field}` as Path<Values>;

  return (
    <>
      <LanguageTabsField
        label={labels.name}
        inputId={`${idPrefix}-name`}
        languages={tabsOf('name')}
        currentLanguage={nameLanguage}
        onLanguageChange={(code) => setNameLanguage(code as Language)}
        languagesLabel={labels.nameLanguages}
        hint={labels.nameHint}
        error={errors.texts?.[nameLanguage]?.name?.message}
      >
        <Input
          key={nameLanguage}
          id={`${idPrefix}-name`}
          lang={nameLanguage}
          placeholder={placeholders.name}
          {...form.register(pathOf(nameLanguage, 'name'))}
        />
      </LanguageTabsField>
      <LanguageTabsField
        label={labels.description}
        inputId={`${idPrefix}-description`}
        languages={tabsOf('description')}
        currentLanguage={descriptionLanguage}
        onLanguageChange={(code) => setDescriptionLanguage(code as Language)}
        languagesLabel={labels.descriptionLanguages}
        hint={labels.descriptionHint}
        error={errors.texts?.[descriptionLanguage]?.description?.message}
      >
        <Textarea
          key={descriptionLanguage}
          id={`${idPrefix}-description`}
          lang={descriptionLanguage}
          placeholder={placeholders.description}
          {...form.register(pathOf(descriptionLanguage, 'description'))}
        />
      </LanguageTabsField>
    </>
  );
}
