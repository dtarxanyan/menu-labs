// vi.mock is hoisted above this import, so the client sees the fakes below.
import { serverApiClient } from '@/api/server-api-client';

const requestState = vi.hoisted(() => ({
  host: 'demo.menulabs.localhost:4300' as string | null,
  languageCookie: undefined as string | undefined,
}));

// Outside a Next server, `server-only` would refuse to load at all.
vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({
  headers: async () => ({
    get: (name: string) => (name === 'host' ? requestState.host : null),
  }),
  cookies: async () => ({
    get: (name: string) =>
      name === 'language' && requestState.languageCookie !== undefined
        ? { name, value: requestState.languageCookie }
        : undefined,
  }),
}));

describe('serverApiClient', () => {
  let calls: { address: string; init: RequestInit }[];

  beforeEach(() => {
    calls = [];
    vi.stubEnv('INTERNAL_API_ADDRESS', 'http://localhost:3000/api');
    vi.stubEnv('API_ADDRESS_TEMPLATE', 'http://{pageHost}:3000/api');
    vi.stubEnv('REQUEST_HOST_HEADER', 'x-request-host');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (address: string, init: RequestInit) => {
        calls.push({ address, init });
        return new Response(JSON.stringify({ data: { menus: [] } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );
  });

  afterEach(() => {
    requestState.host = 'demo.menulabs.localhost:4300';
    requestState.languageCookie = undefined;
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('calls the API at its internal address, naming the address the guest opened, with no cookies', async () => {
    await (await serverApiClient()).public.menus.list();

    expect(calls).toHaveLength(1);
    expect(calls[0].address).toBe('http://localhost:3000/api/public/menus');
    expect(calls[0].init.headers).toMatchObject({
      'x-request-host': 'demo.menulabs.localhost:4300',
    });
    expect(calls[0].init.credentials).toBe('omit');
  });

  // AC6 — the texts come in the page's language: Armenian first, the cookie's after
  it.each([
    [undefined, 'hy'],
    ['ru', 'ru'],
  ])(
    'asks for the texts in the page’s language (cookie %s → %s)',
    async (languageCookie, language) => {
      requestState.languageCookie = languageCookie;

      await (await serverApiClient()).public.menus.list();

      expect(calls[0].init.headers).toMatchObject({
        'accept-language': language,
      });
    },
  );

  it('refuses a request that names no host', async () => {
    requestState.host = null;

    await expect(serverApiClient()).rejects.toThrow(
      'The request names no host',
    );
  });
});
