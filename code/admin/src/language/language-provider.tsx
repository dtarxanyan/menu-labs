import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { IntlProvider } from 'use-intl';
import {
  languageFromCookies,
  rememberLanguage,
  type Language,
} from './languages';
import { textsByLanguage } from './texts';

type LanguageChoice = {
  language: Language;
  chooseLanguage: (language: Language) => void;
};

const LanguageContext = createContext<LanguageChoice | null>(null);

/**
 * The admin's language: the cookie's on start, Armenian without one. A choice is
 * remembered and the texts change at once — there is no server to render again.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() =>
    languageFromCookies(document.cookie),
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  function chooseLanguage(chosenLanguage: Language) {
    rememberLanguage(chosenLanguage);
    setLanguage(chosenLanguage);
  }

  return (
    <LanguageContext.Provider value={{ language, chooseLanguage }}>
      <IntlProvider locale={language} messages={textsByLanguage[language]}>
        {children}
      </IntlProvider>
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageChoice {
  const languageChoice = useContext(LanguageContext);
  if (!languageChoice) {
    throw new Error('useLanguage is used outside LanguageProvider');
  }
  return languageChoice;
}
