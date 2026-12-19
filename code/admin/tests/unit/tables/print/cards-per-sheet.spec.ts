import {
  cardsPerSheetStorageKey,
  readCardsPerSheet,
  rememberCardsPerSheet,
} from '@/tables/print/cards-per-sheet';

describe('the cards-per-sheet choice', () => {
  afterEach(() => window.localStorage.clear());

  // AC2 — four to a sheet when nothing was chosen in this browser
  it('is 4 when nothing was chosen', () => {
    expect(readCardsPerSheet()).toBe(4);
  });

  // AC3 — the last choice holds when the page is opened again
  it.each([1, 2, 4, 8] as const)('reads back %s once remembered', (choice) => {
    rememberCardsPerSheet(choice);

    expect(readCardsPerSheet()).toBe(choice);
  });

  it.each(['16', '3', 'four', ''])(
    'is 4 when the browser holds %j',
    (stored) => {
      window.localStorage.setItem(cardsPerSheetStorageKey, stored);

      expect(readCardsPerSheet()).toBe(4);
    },
  );
});
