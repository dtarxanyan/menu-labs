import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { cardsPerSheetStorageKey } from '@/tables/print/cards-per-sheet';
import { createFakeApiClient } from '../../../support/fake-api-client';
import {
  answerPrintReads,
  cardsInHall,
  openPrintPage,
} from '../../../support/print-data';
import { rememberedLanguage } from '../../../support/render-in-admin';

const apiClient = createFakeApiClient();

const sheets = () => document.querySelectorAll('[data-sheet]');
const cardNumbersOnSheets = () =>
  [...sheets()].map((sheet) =>
    [...sheet.querySelectorAll('[data-table-card]')].map((card) =>
      Number(card.getAttribute('data-table-card')),
    ),
  );

describe('the print page', () => {
  beforeEach(() => {
    rememberedLanguage('en');
    answerPrintReads(apiClient);
  });

  afterEach(() => {
    apiClient.staff.spots.cards.mockReset();
    apiClient.staff.spots.list.mockReset();
    window.localStorage.clear();
  });

  // AC2 — six tables of "Hall", nothing chosen: four on the first sheet, two on the second
  it('lays six cards of "Hall" four to a sheet, the table names in the restaurant’s language', async () => {
    answerPrintReads(apiClient, cardsInHall(6));

    openPrintPage(apiClient, '?area=hall');

    expect(
      await screen.findByRole('heading', { name: 'Print: area «Hall»' }),
    ).toBeInTheDocument();
    expect(cardNumbersOnSheets()).toEqual([
      [1, 2, 3, 4],
      [5, 6],
    ]);
    expect(screen.getByText('6 cards · 2 A4 sheets')).toBeInTheDocument();
    expect(screen.getByText('Card A6, 98×138 mm')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '4' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // The page is in English, the restaurant in Armenian: the card is Armenian.
    const firstCard = screen.getByRole('article', { name: 'Սեղան 1' });
    expect(within(firstCard).queryByText(/Table|Hall/)).toBeNull();
    expect(sheets()[0]).toHaveStyle({ width: '210mm', height: '297mm' });
  });

  // AC3 — the choice changes the sheets and holds when the page is opened again
  it('lays ten cards on 10, 5, 3 and 2 sheets, and remembers the last choice', async () => {
    answerPrintReads(apiClient, cardsInHall(10));
    const { unmount } = openPrintPage(apiClient);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Print: all tables' });

    for (const [choice, sheetCount] of [
      ['1', 10],
      ['2', 5],
      ['4', 3],
      ['8', 2],
    ] as const) {
      await user.click(screen.getByRole('button', { name: choice }));
      expect(sheets()).toHaveLength(sheetCount);
    }
    await user.click(screen.getByRole('button', { name: '2' }));
    expect(window.localStorage.getItem(cardsPerSheetStorageKey)).toBe('2');
    unmount();

    openPrintPage(apiClient);

    await screen.findByRole('heading', { name: 'Print: all tables' });
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(sheets()).toHaveLength(5);
  });

  // AC4 — one table, and every table
  it('holds one table’s card, and every table’s', async () => {
    const { unmount } = openPrintPage(apiClient, '?table=s12');

    expect(
      await screen.findByRole('heading', { name: 'Print: table 12' }),
    ).toBeInTheDocument();
    expect(cardNumbersOnSheets()).toEqual([[12]]);
    expect(apiClient.staff.spots.list).not.toHaveBeenCalled();
    unmount();

    openPrintPage(apiClient);

    await screen.findByRole('heading', { name: 'Print: all tables' });
    expect(cardNumbersOnSheets()).toEqual([[1, 2, 10, 11], [12]]);
  });

  it('opens the browser’s print dialog on "Print", and only then', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    openPrintPage(apiClient);

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Print' }));

    expect(print).toHaveBeenCalledTimes(1);
    print.mockRestore();
  });

  // Planning assumption (2-report.md): an area or a table that is not there any more
  it.each(['?area=gone', '?table=gone'])(
    'says there is nothing to print for %s, with the way back',
    async (query) => {
      openPrintPage(apiClient, query);

      expect(
        await screen.findByText('No tables to print.'),
      ).toBeInTheDocument();
      expect(sheets()).toHaveLength(0);
      await userEvent
        .setup()
        .click(screen.getByRole('link', { name: 'Tables' }));
      expect(
        await screen.findByRole('heading', { name: 'Tables' }),
      ).toBeInTheDocument();
    },
  );

  it('says something went wrong when the cards cannot be read', async () => {
    apiClient.staff.spots.cards.mockResolvedValue({
      outcome: 'networkFailure',
    });

    openPrintPage(apiClient);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
