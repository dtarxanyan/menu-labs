import {
  checkSettings,
  loadSettings,
  requiredSettings,
} from '@/settings/settings';

const localConfig = {
  API_ADDRESS_TEMPLATE: 'http://{pageHost}:3000/api',
  REQUEST_HOST_HEADER: 'x-request-host',
};

describe('checkSettings', () => {
  it('gives the app the two settings it uses', () => {
    expect(checkSettings(localConfig)).toEqual({
      apiAddressTemplate: 'http://{pageHost}:3000/api',
      requestHostHeader: 'x-request-host',
    });
  });

  it('names every missing setting at once', () => {
    expect(() => checkSettings({})).toThrow(
      `Missing required settings: ${requiredSettings.join(', ')}`,
    );
  });

  it.each(requiredSettings.map((name) => [name]))(
    'stops the admin when %s is missing, empty or not text',
    (name) => {
      for (const value of [undefined, '', 42]) {
        expect(() => checkSettings({ ...localConfig, [name]: value })).toThrow(
          `Missing required settings: ${name}`,
        );
      }
    },
  );

  it('stops the admin when the API address has no place for the page host', () => {
    expect(() =>
      checkSettings({
        ...localConfig,
        API_ADDRESS_TEMPLATE: 'http://demo.menulabs.localhost:3000/api',
      }),
    ).toThrow('Invalid settings: API_ADDRESS_TEMPLATE must contain {pageHost}');
  });

  it('stops the admin when the file is not an object', () => {
    expect(() => checkSettings('nonsense')).toThrow(
      'Missing required settings',
    );
  });
});

describe('loadSettings', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    // As the built admin has it; Vitest runs with `/` whatever `base` says.
    vi.stubEnv('BASE_URL', '/admin/');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockReset();
  });

  it('loads config.json from beside the admin', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(localConfig), { status: 200 }),
    );

    await expect(loadSettings()).resolves.toEqual({
      apiAddressTemplate: 'http://{pageHost}:3000/api',
      requestHostHeader: 'x-request-host',
    });
    expect(fetchMock).toHaveBeenCalledWith('/admin/config.json');
  });

  it('fails when the file is not there', async () => {
    fetchMock.mockResolvedValue(new Response('Not found', { status: 404 }));

    await expect(loadSettings()).rejects.toThrow(
      'The settings could not be loaded: config.json answered 404',
    );
  });
});
