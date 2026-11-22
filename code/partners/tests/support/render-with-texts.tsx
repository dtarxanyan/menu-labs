import { render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import commonInArmenian from '../../intl/common/hy.json';
import commonInEnglish from '../../intl/common/en.json';
import commonInRussian from '../../intl/common/ru.json';
import signUpInArmenian from '../../intl/signup/hy.json';
import signUpInEnglish from '../../intl/signup/en.json';
import signUpInRussian from '../../intl/signup/ru.json';
import signInInArmenian from '../../intl/login/hy.json';
import signInInEnglish from '../../intl/login/en.json';
import signInInRussian from '../../intl/login/ru.json';
import landingInArmenian from '../../intl/landing/hy.json';
import landingInEnglish from '../../intl/landing/en.json';
import landingInRussian from '../../intl/landing/ru.json';
import type { Language } from '@/language/languages';

/** The real texts of every page, by language, as the request config loads them. */
export const textsByLanguage = {
  hy: {
    common: commonInArmenian,
    signup: signUpInArmenian,
    login: signInInArmenian,
    landing: landingInArmenian,
  },
  en: {
    common: commonInEnglish,
    signup: signUpInEnglish,
    login: signInInEnglish,
    landing: landingInEnglish,
  },
  ru: {
    common: commonInRussian,
    signup: signUpInRussian,
    login: signInInRussian,
    landing: landingInRussian,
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
