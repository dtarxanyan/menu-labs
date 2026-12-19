import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeApiClient } from '../../../support/fake-api-client';
import { demoCards } from '../../../support/print-data';
import { rememberedLanguage } from '../../../support/render-in-admin';
import {
  answerTablesReads,
  openTablesPage,
  spotsList,
} from '../../../support/tables-data';

const apiClient = createFakeApiClient();

async function chooseAction(ownerName: string, actionName: string) {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: `Actions: ${ownerName}` }),
  );
  await user.click(await screen.findByRole('menuitem', { name: actionName }));
}

// jsdom's Blob has no `text()`; a FileReader reads it.
const textOf = (file: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(file);
  });

const printPageAddress = async () =>
  (await screen.findByTestId('print-page')).textContent;

describe('TablesPage — printing and the QR code', () => {
  beforeEach(() => {
    rememberedLanguage('en');
    answerTablesReads(apiClient);
  });

  afterEach(() => {
    apiClient.staff.spots.list.mockReset();
    apiClient.staff.spots.cards.mockReset();
    apiClient.staff.menus.list.mockReset();
    apiClient.pages.getLinks.mockReset();
    vi.restoreAllMocks();
  });

  // AC4 — every table's cards from the top of "Tables"
  it('opens every table’s print page from "Print all"', async () => {
    openTablesPage(apiClient);

    await userEvent
      .setup()
      .click(await screen.findByRole('link', { name: 'Print all' }));

    expect(await printPageAddress()).toBe('/tables/print');
  });

  it('has no "Print all" while there are no tables', async () => {
    apiClient.staff.spots.list.mockResolvedValue({
      outcome: 'success',
      data: {
        areas: [{ ...spotsList.areas[0], spots: [] }],
        spotsWithoutArea: [],
      },
    });
    openTablesPage(apiClient);

    expect(
      await screen.findByRole('button', { name: 'Add tables' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Print all' })).toBeNull();
  });

  // AC2 — an area's cards from its "⋯"
  it('opens an area’s print page from its "Print cards"', async () => {
    openTablesPage(apiClient);

    await chooseAction('Hall', 'Print cards');

    expect(await printPageAddress()).toBe('/tables/print?area=hall');
  });

  // Planning assumption (2-report.md): an area with no tables has nothing to print
  it('offers no "Print cards" on an area with no tables', async () => {
    openTablesPage(apiClient);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Actions: Terrace' }),
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Rename' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Print cards' })).toBeNull();
  });

  it('gives "No area" no print of its own', async () => {
    openTablesPage(apiClient);

    const noArea = await screen.findByRole('region', { name: 'No area' });

    expect(
      within(noArea).queryByRole('button', { name: 'Actions: No area' }),
    ).toBeNull();
  });

  // AC4 — one table's card from its "⋯"
  it('opens one table’s print page from its "Print card"', async () => {
    openTablesPage(apiClient);

    await chooseAction('Table 12', 'Print card');

    expect(await printPageAddress()).toBe('/tables/print?table=s12');
  });

  // AC1 — the SVG: the code with its fork and knife, no text, `table-<number>.svg`
  it('downloads the table’s QR code alone as table-12.svg', async () => {
    apiClient.staff.spots.cards.mockResolvedValue({
      outcome: 'success',
      data: demoCards,
    });
    const files: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => {
      files.push(file as Blob);
      return 'blob:qr-code';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
    openTablesPage(apiClient);

    await chooseAction('Table 12', 'Download QR code (SVG)');

    await waitFor(() => expect(clicked).toHaveLength(1));
    expect(clicked[0].download).toBe('table-12.svg');
    expect(files[0].type).toBe('image/svg+xml');
    const svg = new DOMParser().parseFromString(
      await textOf(files[0]),
      'image/svg+xml',
    );
    const root = svg.documentElement;
    expect(root.tagName).toBe('svg');
    expect(root.getAttribute('data-link')).toBe(demoCards.cards[4].link);
    expect(root.querySelector('path')).not.toBeNull();
    expect(root.querySelector('image')?.getAttribute('href')).toMatch(
      /^data:image\/svg\+xml/,
    );
    expect(root.querySelector('text, title')).toBeNull();
    expect(root.textContent?.trim()).toBe('');
  });

  it('says something went wrong when the QR code cannot be had', async () => {
    apiClient.staff.spots.cards.mockResolvedValue({
      outcome: 'networkFailure',
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    openTablesPage(apiClient);

    await chooseAction('Table 12', 'Download QR code (SVG)');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(click).not.toHaveBeenCalled();
  });
});
