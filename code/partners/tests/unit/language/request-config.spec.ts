import { textsByLanguage } from '../../support/render-with-texts';

const languageCookie = vi.hoisted(() => ({ value: undefined as string | undefined }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'language' && languageCookie.value !== undefined
        ? { name, value: languageCookie.value }
        : undefined,
  }),
}));

// Outside a Next server, next-intl's wrapper is only a marker; the test calls the
// function inside it, as Next does for every request.
vi.mock('next-intl/server', () => ({
  getRequestConfig: <Config>(createConfig: Config) => createConfig,
}));

async function requestConfig() {
  const { default: createRequestConfig } = await import(
    '@/language/request-config'
  );
  return (createRequestConfig as unknown as () => Promise<unknown>)();
}

describe('the request config', () => {
  afterEach(() => {
    languageCookie.value = undefined;
  });

  // AC4 — a first visit is in Armenian
  it('renders in Armenian, with the Armenian texts, when there is no cookie', async () => {
    await expect(requestConfig()).resolves.toEqual({
      locale: 'hy',
      messages: textsByLanguage.hy,
    });
  });

  // AC4 — the chosen language stays on the next visit
  it('renders in the language the cookie names', async () => {
    languageCookie.value = 'ru';

    await expect(requestConfig()).resolves.toEqual({
      locale: 'ru',
      messages: textsByLanguage.ru,
    });
  });
});
