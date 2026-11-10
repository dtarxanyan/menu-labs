import {
  LanguageSelect,
  type LanguageOption,
} from '@menu-labs/shared/ui/language-select';
import { AM, GB, RU } from 'country-flag-icons/react/3x2';
import { useTranslations } from 'use-intl';
import { useLanguage } from './language-provider';
import { languages, type Language } from './languages';

// SVG, not emoji: Windows draws flag emoji as two letters.
const languageFlags: Record<Language, LanguageOption['flag']> = {
  hy: AM,
  en: GB,
  ru: RU,
};

export function LanguageSwitcher() {
  const translate = useTranslations('common');
  const { language, chooseLanguage } = useLanguage();

  return (
    <LanguageSelect
      value={language}
      onValueChange={(chosen) => chooseLanguage(chosen as Language)}
      label={translate('languageSwitcher.label')}
      options={languages.map((optionLanguage) => ({
        value: optionLanguage,
        name: translate(`languageNames.${optionLanguage}`),
        flag: languageFlags[optionLanguage],
      }))}
    />
  );
}
