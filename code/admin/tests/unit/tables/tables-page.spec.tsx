import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeApiClient } from '../../support/fake-api-client';
import { rememberedLanguage } from '../../support/render-in-admin';
import {
  answerTablesReads,
  openTablesPage,
  spotsList,
} from '../../support/tables-data';

const apiClient = createFakeApiClient();

function rowOf(area: HTMLElement, tableName: string): HTMLElement {
  const row = within(area)
    .getAllByRole('listitem')
    .find((item) => item.textContent?.startsWith(tableName));
  if (!row) {
    throw new Error(`No row for ${tableName}`);
  }
  return row;
}

describe('TablesPage', () => {
  beforeEach(() => {
    rememberedLanguage('en');
    answerTablesReads(apiClient);
  });

  afterEach(() => {
    apiClient.staff.spots.list.mockReset();
    apiClient.staff.menus.list.mockReset();
    apiClient.pages.getLinks.mockReset();
  });

  // AC5 — areas in the order they were made, "No area" last, tables by number
  it('lists the areas in order, "No area" last, each area’s tables by number', async () => {
    openTablesPage(apiClient);

    await screen.findByRole('region', { name: 'Hall' });
    expect(
      screen
        .getAllByRole('region')
        .map((area) => area.getAttribute('aria-label')),
    ).toEqual(['Terrace', 'Hall', 'No area']);
    expect(
      within(screen.getByRole('region', { name: 'Hall' }))
        .getAllByRole('listitem')
        .map((row) => row.firstElementChild?.textContent),
    ).toEqual(['Table 1', 'Table 2', 'Table 10']);
    expect(document.title).toBe('Tables');
  });

  // AC5 — "Table N" in the page's language
  it('names the tables in Armenian on an Armenian page', async () => {
    rememberedLanguage('hy');

    openTablesPage(apiClient);

    const hall = await screen.findByRole('region', { name: 'Hall' });
    expect(within(hall).getByText('Սեղան 1')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Առանց սրահի' }),
    ).toBeInTheDocument();
  });

  it('counts each area’s tables in the page’s language', async () => {
    rememberedLanguage('ru');

    openTablesPage(apiClient);

    // An area's name is the restaurant's own, in one language.
    const hall = await screen.findByRole('region', { name: 'Hall' });
    expect(within(hall).getByText('· 3 стола')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Terrace' })).getByText(
        'Столов пока нет.',
      ),
    ).toBeInTheDocument();
  });

  it('shows each table’s menu: its own, its area’s marked so, or none', async () => {
    openTablesPage(apiClient);

    const hall = await screen.findByRole('region', { name: 'Hall' });
    const tableTwo = rowOf(hall, 'Table 2');
    expect(
      within(tableTwo).getByRole('link', { name: 'Main' }),
    ).toHaveAttribute('href', 'http://demo.menulabs.localhost:4300/menu/main');
    expect(within(tableTwo).getByText('area menu')).toBeInTheDocument();

    const withoutArea = screen.getByRole('region', { name: 'No area' });
    const tableTwelve = rowOf(withoutArea, 'Table 12');
    expect(
      within(tableTwelve).getByRole('link', { name: 'Bar' }),
    ).toBeInTheDocument();
    expect(within(tableTwelve).queryByText('area menu')).toBeNull();
    expect(
      within(rowOf(withoutArea, 'Table 11')).getByText('No menu'),
    ).toBeInTheDocument();
  });

  it('marks a deleted menu, not as a link, and says what a scan opens instead', async () => {
    openTablesPage(apiClient);

    const hall = await screen.findByRole('region', { name: 'Hall' });
    const tableOne = rowOf(hall, 'Table 1');
    expect(within(tableOne).getByText('Summer 2025')).toBeInTheDocument();
    expect(within(tableOne).queryByRole('link')).toBeNull();

    await userEvent
      .setup()
      .click(within(tableOne).getByRole('button', { name: 'Menu deleted' }));

    // The table's own menu gives way to its area's, which opens.
    expect(
      await screen.findByText(
        'This menu is deleted. A scan opens the menu «Main».',
      ),
    ).toBeInTheDocument();
  });

  it('marks an unpublished menu, keeping its link', async () => {
    openTablesPage(apiClient);

    const hall = await screen.findByRole('region', { name: 'Hall' });
    const tableTen = rowOf(hall, 'Table 10');
    expect(
      within(tableTen).getByRole('link', { name: 'Breakfast' }),
    ).toBeInTheDocument();

    await userEvent
      .setup()
      .click(
        within(tableTen).getByRole('button', { name: 'Menu not published' }),
      );

    expect(
      await screen.findByText(
        'This menu is not published. A scan opens the menu «Main».',
      ),
    ).toBeInTheDocument();
  });

  it('says the home page opens when an area’s own menu is deleted', async () => {
    openTablesPage(apiClient);

    const terrace = await screen.findByRole('region', { name: 'Terrace' });
    await userEvent
      .setup()
      .click(within(terrace).getByRole('button', { name: 'Menu deleted' }));

    expect(
      await screen.findByText(
        'This menu is deleted. A scan opens the home page.',
      ),
    ).toBeInTheDocument();
  });

  it('shows "Loading…" until the list is read', async () => {
    apiClient.staff.spots.list.mockReturnValue(new Promise(() => undefined));

    openTablesPage(apiClient);

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('says something went wrong when the list cannot be read, and tries again', async () => {
    apiClient.staff.spots.list
      .mockResolvedValueOnce({ outcome: 'networkFailure' })
      .mockResolvedValue({ outcome: 'success', data: spotsList });

    openTablesPage(apiClient);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('region', { name: 'Hall' }),
    ).toBeInTheDocument();
  });
});
