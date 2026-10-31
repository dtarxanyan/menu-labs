import { validateSettings } from '../../../src/config/configuration';

describe('validateSettings', () => {
  it('accepts the settings when DATABASE_URL is there', () => {
    const settings = { DATABASE_URL: 'postgresql://somewhere/menulabs' };

    expect(validateSettings(settings)).toBe(settings);
  });

  it.each([
    ['missing', {}],
    ['empty', { DATABASE_URL: '' }],
  ])('stops the API when DATABASE_URL is %s', (_case, settings) => {
    expect(() => validateSettings(settings)).toThrow(
      'Missing required settings: DATABASE_URL',
    );
  });
});
