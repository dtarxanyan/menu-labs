import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';
import {
  languageCookieName,
  languageFromCookie,
  type Language,
} from './languages';

/** Each folder of intl/ is one namespace of texts (react-dev.md, Translations). */
export const messageFolders = [
  'common',
  'home',
  'menu',
  'not-found',
  'editing',
] as const;

async function loadMessages(language: Language) {
  const namespaces = await Promise.all(
    messageFolders.map(
      async (folder) =>
        [
          folder,
          (await import(`../../intl/${folder}/${language}.json`)).default,
        ] as const,
    ),
  );
  return Object.fromEntries(namespaces);
}

/** For every request: the language from the cookie, and its texts. */
export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const language = languageFromCookie(
    cookieStore.get(languageCookieName)?.value,
  );
  return { locale: language, messages: await loadMessages(language) };
});
