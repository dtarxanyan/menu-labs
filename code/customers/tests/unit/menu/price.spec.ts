import { formatPrice } from '@/menu/price';

describe('formatPrice', () => {
  it.each([
    [2500, '2\u202f500\u00a0֏'],
    [10_000_000, '10\u202f000\u202f000\u00a0֏'],
    [600, '600\u00a0֏'],
    [0, '0\u00a0֏'],
  ])('writes %i AMD as "%s"', (price, written) => {
    expect(formatPrice(price, 'AMD')).toBe(written);
  });
});
