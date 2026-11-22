'use client';

import {
  LanguageSelect,
  type LanguageOption,
} from '@menu-labs/shared/ui/language-select';
import { AM, GB, RU } from 'country-flag-icons/react/3x2';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  languageCookieLifetimeSeconds,
  languageCookieName,
  languages,
  type Language,
} from './languages';

// SVG, not emoji: Windows draws flag emoji as two letters.
const languageFlags: Record<Language, LanguageOption['flag']> = {
  hy: AM,
  en: GB,
  ru: RU,
};

/** `display`: the current language's flag and name, or its flag alone (ML-0021). */
export function LanguageSwitcher({
  display = 'name',
}: {
  display?: 'name' | 'flag';
}) {
  const translate = useTranslations('common');
  const currentLanguage = useLocale();
  const router = useRouter();

  function chooseLanguage(language: string) {
    // Written by the page, so not HttpOnly; it holds nothing secret.
    document.cookie = `${languageCookieName}=${language}; Path=/; Max-Age=${languageCookieLifetimeSeconds}; SameSite=Lax`;
    // The server renders in the cookie's language, so the page is rendered again.
    router.refresh();
  }

  return (
    <LanguageSelect
      value={currentLanguage}
      onValueChange={chooseLanguage}
      label={translate('languageSwitcher.label')}
      display={display}
      options={languages.map((language) => ({
        value: language,
        name: translate(`languageNames.${language}`),
        flag: languageFlags[language],
      }))}
    />
  );
}
