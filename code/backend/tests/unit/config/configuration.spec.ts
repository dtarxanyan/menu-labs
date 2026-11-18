import {
  appEnvironments,
  requiredSettings,
  validateSettings,
} from '../../../src/config/configuration';

describe('validateSettings', () => {
  const completeSettings = {
    DATABASE_URL: 'postgresql://somewhere/menulabs',
    REQUEST_HOST_HEADER: 'x-request-host',
    PARTNER_SITE_ADDRESS_TEMPLATE: 'http://{partnerAddress}:4200',
    RESTAURANT_SITE_ADDRESS_TEMPLATE: 'http://{restaurantAddress}:4300',
    RESTAURANT_ADMIN_ADDRESS_TEMPLATE: 'http://{restaurantAddress}:4400/admin',
    API_ADDRESS_TEMPLATE: 'http://{address}:3000/api',
    ONE_TIME_CODE_LIFETIME_SECONDS: '60',
    ACCESS_TOKEN_LIFETIME_SECONDS: '900',
    SESSION_LIFETIME_SECONDS: '2592000',
    REFRESH_REUSE_GRACE_SECONDS: '30',
    SIGN_IN_FAILURE_LIMIT: '5',
    SIGN_IN_BLOCK_SECONDS: '900',
    SECURE_COOKIES: 'false',
    APP_ENV: 'local',
    IMAGES_DISK: 'fake',
  };

  it('accepts the settings when every required one is there', () => {
    expect(validateSettings(completeSettings)).toBe(completeSettings);
  });

  it.each(requiredSettings.map((name) => [name]))(
    'stops the API when %s is missing or empty',
    (name) => {
      const missing: Record<string, unknown> = { ...completeSettings };
      delete missing[name];
      const empty = { ...completeSettings, [name]: '' };

      expect(() => validateSettings(missing)).toThrow(
        `Missing required settings: ${name}`,
      );
      expect(() => validateSettings(empty)).toThrow(
        `Missing required settings: ${name}`,
      );
    },
  );

  it('names every missing setting at once', () => {
    expect(() => validateSettings({})).toThrow(
      `Missing required settings: ${requiredSettings.join(', ')}`,
    );
  });

  it.each([['0'], ['-5'], ['1.5'], ['sixty'], ['60s']])(
    'stops the API when the code lifetime is %s',
    (lifetime) => {
      expect(() =>
        validateSettings({
          ...completeSettings,
          ONE_TIME_CODE_LIFETIME_SECONDS: lifetime,
        }),
      ).toThrow(
        'Invalid settings: ONE_TIME_CODE_LIFETIME_SECONDS must be a whole number above 0',
      );
    },
  );

  it.each([
    ['ACCESS_TOKEN_LIFETIME_SECONDS'],
    ['SESSION_LIFETIME_SECONDS'],
    ['REFRESH_REUSE_GRACE_SECONDS'],
    ['SIGN_IN_FAILURE_LIMIT'],
    ['SIGN_IN_BLOCK_SECONDS'],
  ])('stops the API when %s is not a whole number above 0', (name) => {
    for (const value of ['0', '-1', '2.5', 'never']) {
      expect(() =>
        validateSettings({ ...completeSettings, [name]: value }),
      ).toThrow(`Invalid settings: ${name} must be a whole number above 0`);
    }
  });

  it.each([['yes'], ['1'], ['TRUE'], ['on']])(
    'stops the API when SECURE_COOKIES is %s',
    (value) => {
      expect(() =>
        validateSettings({ ...completeSettings, SECURE_COOKIES: value }),
      ).toThrow('Invalid settings: SECURE_COOKIES must be true or false');
    },
  );

  // AC6 — with no APP_ENV the API does not start: covered for every required setting
  // by "stops the API when %s is missing or empty" above.
  it.each(appEnvironments.map((environment) => [environment]))(
    'accepts APP_ENV %s',
    (environment) => {
      const settings = { ...completeSettings, APP_ENV: environment };

      expect(validateSettings(settings)).toBe(settings);
    },
  );

  // AC6
  it.each([['production'], ['LOCAL'], ['test'], ['development']])(
    'stops the API when APP_ENV is %s',
    (value) => {
      expect(() =>
        validateSettings({ ...completeSettings, APP_ENV: value }),
      ).toThrow(
        'Invalid settings: APP_ENV must be one of local, dev, stage, prod',
      );
    },
  );

  it('accepts SECURE_COOKIES true, as on AWS', () => {
    const settings = { ...completeSettings, SECURE_COOKIES: 'true' };

    expect(validateSettings(settings)).toBe(settings);
  });

  // AC6
  it.each([
    [
      'PARTNER_SITE_ADDRESS_TEMPLATE',
      'http://menulabs.localhost:4200',
      '{partnerAddress}',
    ],
    [
      'RESTAURANT_SITE_ADDRESS_TEMPLATE',
      'http://demo.menulabs.localhost:4300',
      '{restaurantAddress}',
    ],
    [
      'RESTAURANT_ADMIN_ADDRESS_TEMPLATE',
      'http://demo.menulabs.localhost:4400/admin',
      '{restaurantAddress}',
    ],
    ['API_ADDRESS_TEMPLATE', 'http://localhost:3000/api', '{address}'],
  ])(
    'stops the API when %s has no place for the address it is given',
    (name, template, placeholder) => {
      expect(() =>
        validateSettings({ ...completeSettings, [name]: template }),
      ).toThrow(`Invalid settings: ${name} must contain ${placeholder}`);
    },
  );

  // AC5 — the configuration side: no Cloudflare setting is needed with the fake disk
  it('needs no Cloudflare setting when images are on the fake disk', () => {
    expect(validateSettings(completeSettings)).toBe(completeSettings);
  });

  it('stops the API when images are on Cloudflare and its settings are missing, naming each', () => {
    expect(() =>
      validateSettings({
        ...completeSettings,
        IMAGES_DISK: 'cloudflareImages',
      }),
    ).toThrow(
      'Missing required settings: CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_IMAGES_API_TOKEN, CLOUDFLARE_IMAGES_DELIVERY_ADDRESS',
    );
  });

  it('accepts images on Cloudflare with its settings', () => {
    const onCloudflare = {
      ...completeSettings,
      IMAGES_DISK: 'cloudflareImages',
      CLOUDFLARE_ACCOUNT_ID: 'account',
      CLOUDFLARE_IMAGES_API_TOKEN: 'token',
      CLOUDFLARE_IMAGES_DELIVERY_ADDRESS: 'https://imagedelivery.net/hash',
    };

    expect(validateSettings(onCloudflare)).toBe(onCloudflare);
  });

  it('stops the API when IMAGES_DISK names no disk', () => {
    expect(() =>
      validateSettings({ ...completeSettings, IMAGES_DISK: 'cloudflare' }),
    ).toThrow(
      'Invalid settings: IMAGES_DISK must be one of cloudflareImages, fake',
    );
  });
});
