import {
  checkSettings,
  readServerSettings,
  requiredSettings,
} from '@/settings/settings';

describe('settings', () => {
  const completeEnvironment = {
    INTERNAL_API_ADDRESS: 'http://localhost:3000/api',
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

  it('reads only what the server needs to call the API', () => {
    expect(
      readServerSettings({
        ...completeEnvironment,
        DATABASE_URL: 'postgresql://never-read-here',
      }),
    ).toEqual({
      internalApiAddress: 'http://localhost:3000/api',
      requestHostHeader: 'x-request-host',
    });
  });
});
