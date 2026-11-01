import {
  isHostname,
  normalizeHostname,
  splitFirstLabel,
} from '../../../src/common/hostname';

describe('normalizeHostname', () => {
  it.each([
    ['demo.menulabs.localhost', 'demo.menulabs.localhost'],
    ['Demo.MenuLabs.LOCALHOST', 'demo.menulabs.localhost'],
    ['demo.menulabs.localhost:4300', 'demo.menulabs.localhost'],
    [' Demo.menulabs.localhost:3000 ', 'demo.menulabs.localhost'],
  ])('turns %p into %p', (address, hostname) => {
    expect(normalizeHostname(address)).toBe(hostname);
  });
});

describe('isHostname', () => {
  it.each([
    ['menulabs.localhost'],
    ['demo.menulabs.localhost'],
    ['burger-house.menulabs.com'],
    ['7eleven.menulabs.com'],
    ['localhost'],
    [`${'a'.repeat(63)}.menulabs.com`],
  ])('accepts %p', (hostname) => {
    expect(isHostname(hostname)).toBe(true);
  });

  it.each([
    ['empty', ''],
    ['a space', 'demo menulabs.localhost'],
    ['a slash', 'demo/menulabs.localhost'],
    [
      'two addresses joined, as Node joins a repeated header',
      'a.localhost, b.localhost',
    ],
    ['an empty label', 'demo..menulabs.localhost'],
    ['a trailing dot', 'menulabs.localhost.'],
    ['a label starting with a hyphen', '-demo.menulabs.localhost'],
    ['a label ending with a hyphen', 'demo-.menulabs.localhost'],
    ['a label of 64 characters', `${'a'.repeat(64)}.menulabs.com`],
    ['more than 253 characters', `${'a.'.repeat(127)}com`],
    ['16 KB of letters', 'a'.repeat(16 * 1024)],
  ])('refuses %s', (_case, hostname) => {
    expect(isHostname(hostname)).toBe(false);
  });
});

describe('splitFirstLabel', () => {
  it('splits a restaurant subdomain into the slug and the partner domain', () => {
    expect(splitFirstLabel('demo.menulabs.localhost')).toEqual({
      firstLabel: 'demo',
      rest: 'menulabs.localhost',
    });
  });

  it('splits only the first label off a deeper name', () => {
    expect(splitFirstLabel('a.demo.menulabs.localhost')).toEqual({
      firstLabel: 'a',
      rest: 'demo.menulabs.localhost',
    });
  });

  it.each([['localhost'], [''], ['.menulabs.localhost'], ['demo.']])(
    'gives nothing for %p, which has no label on both sides of a dot',
    (hostname) => {
      expect(splitFirstLabel(hostname)).toBeNull();
    },
  );
});
