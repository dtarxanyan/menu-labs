import {
  checkSettings,
  readBrowserSettings,
  readServerSettings,
  requiredSettings,
} from '@/settings/settings';

describe('settings', () => {
  const completeEnvironment = {
    INTERNAL_API_ADDRESS: 'http://localhost:3000/api',
    API_ADDRESS_TEMPLATE: 'http://{pageHost}:3000/api',
    REQUEST_HOST_HEADER: 'x-request-host',
  };

  it('accepts the settings when every required one is there', () => {
    expect(() => checkSettings(completeEnvironment)).not.toThrow();
  });

  it('names every missing setting at once', () => {
    expect(() => checkSettings({})).toThrow(
      `Missing required settings: ${requiredSettings.join(', ')}`,
    );
  });

  it.each(requiredSettings.map((name) => [name]))(
    'stops the server when %s is missing or empty',
    (name) => {
      expect(() =>
        checkSettings({ ...completeEnvironment, [name]: undefined }),
      ).toThrow(`Missing required settings: ${name}`);
      expect(() =>
        checkSettings({ ...completeEnvironment, [name]: '' }),
      ).toThrow(`Missing required settings: ${name}`);
    },
  );

  it('stops the server when the API address has no place for the page host', () => {
    expect(() =>
      checkSettings({
        ...completeEnvironment,
        API_ADDRESS_TEMPLATE: 'http://menulabs.localhost:3000/api',
      }),
    ).toThrow('Invalid settings: API_ADDRESS_TEMPLATE must contain {pageHost}');
  });

  // ML-0021 — the server reads the partner's links at the API's own address
  it('gives the server the internal API address and the header name', () => {
    expect(readServerSettings(completeEnvironment)).toEqual({
      internalApiAddress: 'http://localhost:3000/api',
      requestHostHeader: 'x-request-host',
    });
  });

  // AC5 — the API's address comes from a setting
  it('gives the browser only the API address template and the header name', () => {
    expect(
      readBrowserSettings({
        ...completeEnvironment,
        DATABASE_URL: 'postgresql://never-to-the-browser',
      }),
    ).toEqual({
      apiAddressTemplate: 'http://{pageHost}:3000/api',
      requestHostHeader: 'x-request-host',
    });
  });
});
