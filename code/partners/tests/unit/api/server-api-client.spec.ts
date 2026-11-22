// vi.mock is hoisted above this import, so the client sees the fakes below.
import { serverApiClient } from '@/api/server-api-client';

const requestState = vi.hoisted(() => ({
  host: 'menulabs.localhost:4200' as string | null,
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
        return new Response(JSON.stringify({ data: {} }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );
  });

  afterEach(() => {
    requestState.host = 'menulabs.localhost:4200';
    requestState.languageCookie = undefined;
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  // ML-0021 AC1 — the partner's links, read while the page renders
  it('calls the API at its internal address, naming the address the visitor opened, with no cookies', async () => {
    await (await serverApiClient()).pages.getLinks();

    expect(calls).toHaveLength(1);
    expect(calls[0].address).toBe('http://localhost:3000/api/pages/links');
    expect(calls[0].init.headers).toMatchObject({
      'x-request-host': 'menulabs.localhost:4200',
    });
    expect(calls[0].init.credentials).toBe('omit');
  });

  it.each([
    [undefined, 'hy'],
    ['en', 'en'],
  ])(
    'asks in the page’s language (cookie %s → %s)',
    async (languageCookie, language) => {
      requestState.languageCookie = languageCookie;

      await (await serverApiClient()).pages.getLinks();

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
