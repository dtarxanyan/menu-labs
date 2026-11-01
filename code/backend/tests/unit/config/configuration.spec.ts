import { validateSettings } from '../../../src/config/configuration';

describe('validateSettings', () => {
  const completeSettings = {
    DATABASE_URL: 'postgresql://somewhere/menulabs',
    REQUEST_HOST_HEADER: 'x-request-host',
    RESTAURANT_ADMIN_ADDRESS_TEMPLATE: 'http://{restaurantAddress}:4400/admin',
    ONE_TIME_CODE_LIFETIME_SECONDS: '60',
  };

  it('accepts the settings when every required one is there', () => {
    expect(validateSettings(completeSettings)).toBe(completeSettings);
  });

  it.each([
    ['DATABASE_URL'],
    ['REQUEST_HOST_HEADER'],
    ['RESTAURANT_ADMIN_ADDRESS_TEMPLATE'],
    ['ONE_TIME_CODE_LIFETIME_SECONDS'],
  ])('stops the API when %s is missing or empty', (name) => {
    const missing: Record<string, unknown> = { ...completeSettings };
    delete missing[name];
    const empty = { ...completeSettings, [name]: '' };

    expect(() => validateSettings(missing)).toThrow(
      `Missing required settings: ${name}`,
    );
    expect(() => validateSettings(empty)).toThrow(
      `Missing required settings: ${name}`,
    );
  });

  it('names every missing setting at once', () => {
    expect(() => validateSettings({})).toThrow(
      'Missing required settings: DATABASE_URL, REQUEST_HOST_HEADER, RESTAURANT_ADMIN_ADDRESS_TEMPLATE, ONE_TIME_CODE_LIFETIME_SECONDS',
    );
  });

  it('stops the API when the address template has no place for the restaurant', () => {
    expect(() =>
      validateSettings({
        ...completeSettings,
        RESTAURANT_ADMIN_ADDRESS_TEMPLATE: 'http://menulabs.localhost/admin',
      }),
    ).toThrow(
      'Invalid settings: RESTAURANT_ADMIN_ADDRESS_TEMPLATE must contain {restaurantAddress}',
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
});
