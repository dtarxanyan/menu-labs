'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@menu-labs/shared/ui/components/select';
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
const languageFlags: Record<Language, typeof AM> = {
  hy: AM,
  en: GB,
  ru: RU,
};

export function LanguageSwitcher() {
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
    <Select value={currentLanguage} onValueChange={chooseLanguage}>
      <SelectTrigger
        aria-label={translate('languageSwitcher.label')}
        className="w-36"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {languages.map((language) => {
          const Flag = languageFlags[language];
          return (
            <SelectItem key={language} value={language}>
              {/* Beside the name, which already says the language. */}
              <Flag
                aria-hidden="true"
                data-testid={`flag-${language}`}
                className="h-3 w-[18px] shrink-0 rounded-[2px]"
              />
              {translate(`languageNames.${language}`)}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
