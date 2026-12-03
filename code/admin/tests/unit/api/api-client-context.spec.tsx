// @vitest-environment-options {"url": "http://demo.menulabs.localhost:4400/admin/"}
import type { ApiClient } from '@menu-labs/shared/api';
import { render } from '@testing-library/react';
import { ApiClientProvider, useApiClient } from '@/api/api-client-context';
import { LanguageProvider } from '@/language/language-provider';
import { SettingsProvider } from '@/settings/settings-context';
import { rememberedLanguage } from '../../support/render-in-admin';

const localSettings = {
  apiAddressTemplate: 'http://{pageHost}:3000/api',
  requestHostHeader: 'x-request-host',
};

describe('ApiClientProvider', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("calls the API on the restaurant's own host, naming it, in the page's language and carrying cookies", async () => {
    let apiClient: ApiClient | undefined;
    function KeepClient() {
      apiClient = useApiClient();
      return null;
    }
    rememberedLanguage('ru');
    render(
      <LanguageProvider>
        <SettingsProvider settings={localSettings}>
          <ApiClientProvider>
            <KeepClient />
          </ApiClientProvider>
        </SettingsProvider>
      </LanguageProvider>,
    );

    await apiClient?.auth.signOut();

    // The page's language, so the API names menus in it (ML-0029).
    expect(fetchMock).toHaveBeenCalledWith(
      'http://demo.menulabs.localhost:3000/api/auth/sign-out',
      expect.objectContaining({
        headers: {
          'x-request-host': 'demo.menulabs.localhost',
          'accept-language': 'ru',
        },
        credentials: 'include',
      }),
    );
  });

  it('fails loudly when a component asks for the client outside it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function AskForClient() {
      useApiClient();
      return null;
    }

    expect(() => render(<AskForClient />)).toThrow(
      'useApiClient is used outside ApiClientProvider',
    );
  });
});
