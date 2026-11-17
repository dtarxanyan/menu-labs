import type { LocalizedTexts, MenuTexts } from '@menu-labs/shared/api';
import type { Language } from '../generated/prisma/client';

/** A record with its texts in every language filled in — a menu, a category, a dish. */
export type TranslatedRecord = {
  id: string;
  translations: {
    language: Language;
    name: string;
    description: string | null;
  }[];
};

/**
 * The texts a reader gets: in the language asked for, else in the restaurant's — the
 * name and description of one language together (nest-dev.md, Texts in several
 * languages).
 */
export function textsToShow(
  record: TranslatedRecord,
  requestedLanguage: Language | undefined,
  restaurantLanguage: Language,
): MenuTexts {
  const texts =
    record.translations.find(
      (translation) => translation.language === requestedLanguage,
    ) ??
    record.translations.find(
      (translation) => translation.language === restaurantLanguage,
    );
  if (!texts) {
    // The restaurant's language cannot be removed (FR8); a record without it is a bug.
    throw new Error(`${record.id} has no texts in ${restaurantLanguage}`);
  }
  return { name: texts.name, description: texts.description };
}

/** Every language filled in, with no fallback — for one record's edit form (FR8). */
export function allTexts(record: TranslatedRecord): LocalizedTexts {
  return Object.fromEntries(
    record.translations.map((translation) => [
      translation.language,
      { name: translation.name, description: translation.description },
    ]),
  );
}

/** The record's translation rows in `language` — none or one. */
export function translationsIn<Translation extends { language: Language }>(
  record: { translations: Translation[] },
  language: Language,
): Translation[] {
  return record.translations.filter(
    (translation) => translation.language === language,
  );
}
