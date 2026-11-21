// Grouped by a narrow space that never breaks a number in two.
const groupSeparator = '\u202f';

/** The currency's own sign — ֏ for AMD — or its code when it has none. */
export function currencySign(currency: string): string {
  const sign = new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
  })
    .formatToParts(0)
    .find((part) => part.type === 'currency')?.value;
  return sign ?? currency;
}

/**
 * A price as a guest reads it: the whole number grouped by spaces, then the currency's
 * sign — "2 500 ֏" — the same in every language (ML-0018 planning).
 */
export function formatPrice(price: number, currency: string): string {
  const grouped = String(price).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    groupSeparator,
  );
  return `${grouped}\u00a0${currencySign(currency)}`;
}
