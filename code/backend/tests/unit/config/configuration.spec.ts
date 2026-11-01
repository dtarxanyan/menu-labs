import { validateSettings } from '../../../src/config/configuration';

describe('validateSettings', () => {
  const completeSettings = {
    DATABASE_URL: 'postgresql://somewhere/menulabs',
    REQUEST_HOST_HEADER: 'x-request-host',
  };

  it('accepts the settings when every required one is there', () => {
    expect(validateSettings(completeSettings)).toBe(completeSettings);
  });

  it.each([['DATABASE_URL'], ['REQUEST_HOST_HEADER']])(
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
      'Missing required settings: DATABASE_URL, REQUEST_HOST_HEADER',
    );
  });
});
