// @vitest-environment-options {"url": "http://demo.menulabs.localhost:4300/menu/main"}
import { render } from '@testing-library/react';
import {
  ApiClientProvider,
  useApiClient,
  type GetApiClient,
} from '@/api/api-client-context';
import { SettingsProvider } from '@/settings/settings-context';

const localSettings = {
  apiAddressTemplate: 'http://{pageHost}:3000/api',
  requestHostHeader: 'x-request-host',
};

function renderAndKeepClient() {
  let getApiClient: GetApiClient | undefined;
  function KeepClient() {
    getApiClient = useApiClient();
    return null;
  }
  render(
    <SettingsProvider settings={localSettings}>
      <ApiClientProvider>
        <KeepClient />
      </ApiClientProvider>
    </SettingsProvider>,
  );
  return getApiClient as GetApiClient;
}

describe('ApiClientProvider', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: { actions: [] } }), {
        status: 200,
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  // AC2 — edit mode's calls go to the API on the page's own host, with the staff cookies
  it('builds the client from the settings and the host the page is open on', async () => {
    const getApiClient = renderAndKeepClient();

    await getApiClient().rbac.getAllowedActions();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://demo.menulabs.localhost:3000/api/rbac/allowed-actions',
      expect.objectContaining({
        headers: expect.objectContaining({
          'x-request-host': 'demo.menulabs.localhost',
        }),
        credentials: 'include',
      }),
    );
  });

  it('makes the client once and gives the same one every time', () => {
    const getApiClient = renderAndKeepClient();

    expect(getApiClient()).toBe(getApiClient());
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
