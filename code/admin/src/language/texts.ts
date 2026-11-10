import commonInArmenian from '../../intl/common/hy.json';
import commonInEnglish from '../../intl/common/en.json';
import commonInRussian from '../../intl/common/ru.json';
import homeInArmenian from '../../intl/home/hy.json';
import homeInEnglish from '../../intl/home/en.json';
import homeInRussian from '../../intl/home/ru.json';
import type { Language } from './languages';

/**
 * Every text of the admin, by language, each folder of intl/ one namespace
 * (react-dev.md, Translations). All of them are in the bundle: a few kilobytes, and a
 * switch needs no request.
 */
export const textsByLanguage = {
  hy: { common: commonInArmenian, home: homeInArmenian },
  en: { common: commonInEnglish, home: homeInEnglish },
  ru: { common: commonInRussian, home: homeInRussian },
} satisfies Record<Language, Record<string, unknown>>;
