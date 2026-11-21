import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import commonInArmenian from '../../intl/common/hy.json';
import commonInEnglish from '../../intl/common/en.json';
import commonInRussian from '../../intl/common/ru.json';
import homeInArmenian from '../../intl/home/hy.json';
import homeInEnglish from '../../intl/home/en.json';
import homeInRussian from '../../intl/home/ru.json';
import menuInArmenian from '../../intl/menu/hy.json';
import menuInEnglish from '../../intl/menu/en.json';
import menuInRussian from '../../intl/menu/ru.json';
import notFoundInArmenian from '../../intl/not-found/hy.json';
import notFoundInEnglish from '../../intl/not-found/en.json';
import notFoundInRussian from '../../intl/not-found/ru.json';
import editingInArmenian from '../../intl/editing/hy.json';
import editingInEnglish from '../../intl/editing/en.json';
import editingInRussian from '../../intl/editing/ru.json';
import type { Language } from '@/language/languages';

/** The real texts of every page, by language, as the request config loads them. */
export const textsByLanguage = {
  hy: {
    common: commonInArmenian,
    home: homeInArmenian,
    menu: menuInArmenian,
    'not-found': notFoundInArmenian,
    editing: editingInArmenian,
  },
  en: {
    common: commonInEnglish,
    home: homeInEnglish,
    menu: menuInEnglish,
    'not-found': notFoundInEnglish,
    editing: editingInEnglish,
  },
  ru: {
    common: commonInRussian,
    home: homeInRussian,
    menu: menuInRussian,
    'not-found': notFoundInRussian,
    editing: editingInRussian,
  },
};

/** Renders a client component with the real texts of one language, as the layout does. */
export function renderWithTexts(
  component: ReactElement,
  language: Language = 'en',
) {
  return render(
    <NextIntlClientProvider
      locale={language}
      messages={textsByLanguage[language]}
    >
      {component}
    </NextIntlClientProvider>,
  );
}
