import { reservedSlugs } from '../../../src/restaurant/reserved-slugs';

describe('reservedSlugs', () => {
  it('never makes a reserved slug out of a number', () => {
    expect([...reservedSlugs].every((slug) => !/-\d+$/.test(slug))).toBe(true);
  });
});
