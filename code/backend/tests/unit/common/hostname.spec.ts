import {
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
