import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import commonInArmenian from '../../intl/common/hy.json';
import commonInEnglish from '../../intl/common/en.json';
import commonInRussian from '../../intl/common/ru.json';
import type { Language } from '@/language/languages';

/** The real texts of every page, by language, as the request config loads them. */
export const textsByLanguage = {
  hy: { common: commonInArmenian },
  en: { common: commonInEnglish },
  ru: { common: commonInRussian },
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
