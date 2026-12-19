import type { LanguageCode } from '@menu-labs/shared/api';
import { createTranslator } from 'use-intl';
import { textsByLanguage } from '@/language/texts';

/**
 * Names a table in the restaurant's own language, "Սեղան 12", whatever language the admin
 * is read in: a printed card is for the restaurant's guests (SPEC-0003, FR12a, FR15).
 */
export function tableNameIn(
  language: LanguageCode,
): (number: number) => string {
  const translate = createTranslator({
    locale: language,
    messages: textsByLanguage[language],
    namespace: 'tables',
  });
  return (number) => translate('tableName', { number });
}
