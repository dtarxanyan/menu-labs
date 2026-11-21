import type { LocalizedTexts } from '@menu-labs/shared/api';
import { z } from 'zod';
import {
  hasNameCharacters,
  maximumDescriptionLength,
  maximumNameLength,
  type FieldErrorText,
  type NameRule,
} from '@/forms/field-rules';
import { languages, type Language } from '@/language/languages';

/** A name and a description in each language, as the form holds them. */
export type TextsValues = Record<
  Language,
  { name: string; description: string }
>;

/**
 * The texts' rules (SPEC-0002, FR7, FR8): in every language a name of at most 120
 * characters, of its kind's characters, a description of at most 500; the restaurant's
 * language must have a name, and so must any language with a description.
 */
export function textsSchema(
  restaurantLanguage: Language,
  nameRule: NameRule,
  fieldErrorText: FieldErrorText,
) {
  const inOneLanguage = z.object({
    name: z
      .string()
      .trim()
      .max(maximumNameLength, { error: fieldErrorText('tooLong') })
      .refine((name) => hasNameCharacters(name, nameRule), {
        error: fieldErrorText('invalidCharacters'),
      }),
    description: z
      .string()
      .trim()
      .max(maximumDescriptionLength, { error: fieldErrorText('tooLong') }),
  });
  return z
    .object(
      Object.fromEntries(
        languages.map((language) => [language, inOneLanguage]),
      ) as Record<Language, typeof inOneLanguage>,
    )
    .superRefine((texts, context) => {
      for (const language of languages) {
        const { name, description } = texts[language];
        if (
          name === '' &&
          (language === restaurantLanguage || description !== '')
        ) {
          context.addIssue({
            code: 'custom',
            path: [language, 'name'],
            message: fieldErrorText('required'),
          });
        }
      }
    });
}

/** The form's texts from what the API holds: an empty name and description where none. */
export function textsValuesOf(texts: LocalizedTexts): TextsValues {
  return Object.fromEntries(
    languages.map((language) => [
      language,
      {
        name: texts[language]?.name ?? '',
        description: texts[language]?.description ?? '',
      },
    ]),
  ) as TextsValues;
}

/**
 * What saving changes: each language whose texts changed is written; one emptied — never
 * the restaurant's — is removed (ML-0019 planning).
 */
export function textChanges(
  saved: LocalizedTexts,
  edited: TextsValues,
  restaurantLanguage: Language,
): {
  save: { language: Language; texts: { name: string; description?: string } }[];
  remove: Language[];
} {
  const save: {
    language: Language;
    texts: { name: string; description?: string };
  }[] = [];
  const remove: Language[] = [];
  for (const language of languages) {
    const name = edited[language].name.trim();
    const description = edited[language].description.trim();
    const before = saved[language];
    if (name !== '') {
      if (before?.name !== name || (before.description ?? '') !== description) {
        save.push({
          language,
          texts: description === '' ? { name } : { name, description },
        });
      }
    } else if (before && language !== restaurantLanguage) {
      remove.push(language);
    }
  }
  return { save, remove };
}
