import type { StaffSpotsData } from '@menu-labs/shared/api';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeApiClient } from '../../support/fake-api-client';
import { rememberedLanguage } from '../../support/render-in-admin';
import {
  answerTablesReads,
  bar,
  main,
  openTablesPage,
  spotsList,
} from '../../support/tables-data';

const apiClient = createFakeApiClient();
const success = { outcome: 'success', data: undefined } as const;
const quantityError = 'Enter a whole number from 1 to 100';

/** The list with "Terrace" opening the menu "Main". */
const withTerraceMenu: StaffSpotsData = {
  ...spotsList,
  areas: [{ ...spotsList.areas[0], menu: main }, spotsList.areas[1]],
};

async function openTableAction(tableName: string, actionName: string) {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: `Actions: ${tableName}` }),
  );
  await user.click(await screen.findByRole('menuitem', { name: actionName }));
  return user;
}

async function choose(
  user: ReturnType<typeof userEvent.setup>,
  fieldName: string,
  optionName: string,
) {
  await user.click(screen.getByRole('combobox', { name: fieldName }));
  await user.click(await screen.findByRole('option', { name: optionName }));
}

function answerList(list: StaffSpotsData) {
  apiClient.staff.spots.list.mockResolvedValue({
    outcome: 'success',
    data: list,
  });
}

describe('TablesPage — tables', () => {
  beforeEach(() => {
    rememberedLanguage('en');
    answerTablesReads(apiClient);
    for (const call of [
      apiClient.staff.spots.setMenu,
      apiClient.staff.spots.removeMenu,
      apiClient.staff.spots.move,
      apiClient.staff.spots.delete,
    ]) {
      call.mockResolvedValue(success);
    }
  });

  afterEach(() => {
    for (const call of [
      ...Object.values(apiClient.staff.spots),
      ...Object.values(apiClient.staff.areas),
      apiClient.staff.menus.list,
      apiClient.pages.getLinks,
    ]) {
      call.mockReset();
    }
  });

  describe('Add tables', () => {
    // AC3 — 5 to "Terrace" after table 10: 11 to 15 appear there; no name field
    it('adds tables by how many, with an area, and the list then shows them', async () => {
      apiClient.staff.spots.create.mockResolvedValue({
        outcome: 'success',
        data: {
          spots: [11, 12, 13, 14, 15].map((number) => ({
            id: `new-${number}`,
            number,
          })),
        },
      });
      openTablesPage(apiClient);
      const user = userEvent.setup();

      await user.click(
        await screen.findByRole('button', { name: 'Add tables' }),
      );
      const dialog = screen.getByRole('dialog', { name: 'Add tables' });
      // A table's number is its only name: nothing to type it in.
      expect(within(dialog).queryByRole('textbox')).toBeNull();
      const quantity = within(dialog).getByRole('spinbutton', {
        name: 'How many tables',
      });
      expect(quantity).toHaveValue(1);
      await user.clear(quantity);
      await user.type(quantity, '5');
      await choose(user, 'Area', 'Terrace');

      answerList({
        ...spotsList,
        areas: [
          {
            ...spotsList.areas[0],
            spots: [11, 12, 13, 14, 15].map((number) => ({
              id: `new-${number}`,
              number,
              menu: null,
              menuFrom: null,
            })),
          },
          spotsList.areas[1],
        ],
      });
      await user.click(within(dialog).getByRole('button', { name: 'Create' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(apiClient.staff.spots.create).toHaveBeenCalledWith({
        quantity: 5,
        areaId: 'terrace',
      });
      const terrace = await screen.findByRole('region', { name: 'Terrace' });
      expect(
        within(terrace)
          .getAllByRole('listitem')
          .map((row) => row.firstElementChild?.textContent),
      ).toEqual(['Table 11', 'Table 12', 'Table 13', 'Table 14', 'Table 15']);
    });

    it('starts at the area its "Add tables here" was pressed in, and sends the menu chosen', async () => {
      apiClient.staff.spots.create.mockResolvedValue({
        outcome: 'success',
        data: { spots: [{ id: 'new-11', number: 11 }] },
      });
      openTablesPage(apiClient);
      const user = userEvent.setup();

      await user.click(
        await screen.findByRole('button', { name: 'Actions: Hall' }),
      );
      await user.click(
        await screen.findByRole('menuitem', { name: 'Add tables here' }),
      );
      expect(screen.getByRole('combobox', { name: 'Area' })).toHaveTextContent(
        'Hall',
      );
      await choose(user, 'Menu', 'Bar');
      await user.click(screen.getByRole('button', { name: 'Create' }));

      await waitFor(() =>
        expect(apiClient.staff.spots.create).toHaveBeenCalledWith({
          quantity: 1,
          areaId: 'hall',
          menuId: 'bar',
        }),
      );
    });

    // AC3 — 1 to 100 only
    it.each([['0'], ['101'], ['2.5']])(
      'refuses %s in the browser, sending nothing',
      async (typed) => {
        openTablesPage(apiClient);
        const user = userEvent.setup();

        await user.click(
          await screen.findByRole('button', { name: 'Add tables' }),
        );
        const quantity = screen.getByRole('spinbutton', {
          name: 'How many tables',
        });
        await user.clear(quantity);
        await user.type(quantity, typed);
        await user.click(screen.getByRole('button', { name: 'Create' }));

        expect(await screen.findByText(quantityError)).toBeInTheDocument();
        expect(apiClient.staff.spots.create).not.toHaveBeenCalled();
      },
    );

    it('says so when someone added tables at the same moment', async () => {
      apiClient.staff.spots.create.mockResolvedValue({
        outcome: 'error',
        statusCode: 409,
        message: 'spotNumbersTaken',
      });
      openTablesPage(apiClient);
      const user = userEvent.setup();

      await user.click(
        await screen.findByRole('button', { name: 'Add tables' }),
      );
      await user.click(screen.getByRole('button', { name: 'Create' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Someone added tables at the same moment. Nothing was added: try again.',
      );
      await waitFor(() =>
        expect(apiClient.staff.spots.list).toHaveBeenCalledTimes(2),
      );
    });
  });

  describe('A table’s menu', () => {
    it('sets a menu of its own on a table that reads its area’s', async () => {
      openTablesPage(apiClient);

      const user = await openTableAction('Table 2', 'Table menu');
      expect(
        screen.getByRole('dialog', { name: 'Menu of table 2' }),
      ).toBeInTheDocument();
      // The area's menu is not the table's own: the picker starts at "No menu".
      expect(screen.getByRole('combobox', { name: 'Menu' })).toHaveTextContent(
        'No menu',
      );
      await choose(user, 'Menu', 'Bar');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(apiClient.staff.spots.setMenu).toHaveBeenCalledWith('s2', {
          menuId: 'bar',
        }),
      );
    });

    it('removes a table’s own menu when "No menu" is chosen', async () => {
      openTablesPage(apiClient);

      const user = await openTableAction('Table 12', 'Table menu');
      expect(screen.getByRole('combobox', { name: 'Menu' })).toHaveTextContent(
        bar.name,
      );
      await choose(user, 'Menu', 'No menu');
      await user.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(apiClient.staff.spots.removeMenu).toHaveBeenCalledWith('s12'),
      );
    });
  });

  describe('Moving a table', () => {
    // AC4 — its own menu, to an area with a menu: keep or take
    it('asks keep or take when a table with its own menu goes to an area with a menu', async () => {
      answerList(withTerraceMenu);
      openTablesPage(apiClient);

      const user = await openTableAction('Table 10', 'Move');
      expect(
        screen.getByRole('combobox', { name: 'Move to' }),
      ).toHaveTextContent('Terrace');
      await user.click(screen.getByRole('button', { name: 'Next' }));

      const question = await screen.findByRole('alertdialog', {
        name: 'Move table 10',
      });
      expect(question).toHaveAccessibleDescription(
        'The table has its own menu «Breakfast». Keep it, or take the menu of area «Terrace» («Main»)?',
      );
      expect(apiClient.staff.spots.move).not.toHaveBeenCalled();
      await user.click(
        within(question).getByRole('button', { name: 'Take the area menu' }),
      );

      await waitFor(() =>
        expect(apiClient.staff.spots.move).toHaveBeenCalledWith('s10', {
          areaId: 'terrace',
          keepOwnMenu: false,
        }),
      );
    });

    // AC4 — to a place with no menu: keep or remove
    it('asks keep or remove when the new place has no menu', async () => {
      openTablesPage(apiClient);

      const user = await openTableAction('Table 10', 'Move');
      await choose(user, 'Move to', 'No area');
      await user.click(screen.getByRole('button', { name: 'Next' }));

      const question = await screen.findByRole('alertdialog');
      expect(question).toHaveAccessibleDescription(
        'The table has its own menu «Breakfast». Where you are moving it there is no menu. Keep the table’s menu or remove it?',
      );
      await user.click(within(question).getByRole('button', { name: 'Keep' }));

      await waitFor(() =>
        expect(apiClient.staff.spots.move).toHaveBeenCalledWith('s10', {
          areaId: null,
          keepOwnMenu: true,
        }),
      );
    });

    // AC4 — no menu of its own: no question, and it shows the new area's menu
    it('moves a table with no menu of its own at once, and it shows the new area’s menu', async () => {
      answerList(withTerraceMenu);
      openTablesPage(apiClient);

      const user = await openTableAction('Table 2', 'Move');
      answerList({
        ...withTerraceMenu,
        areas: [
          {
            ...withTerraceMenu.areas[0],
            spots: [{ id: 's2', number: 2, menu: main, menuFrom: 'area' }],
          },
          withTerraceMenu.areas[1],
        ],
      });
      await user.click(screen.getByRole('button', { name: 'Move' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(apiClient.staff.spots.move).toHaveBeenCalledWith('s2', {
        areaId: 'terrace',
        keepOwnMenu: true,
      });
      const terrace = await screen.findByRole('region', { name: 'Terrace' });
      await waitFor(() =>
        expect(within(terrace).getByText('Table 2')).toBeInTheDocument(),
      );
      expect(within(terrace).getAllByText('area menu').length).toBeGreaterThan(
        0,
      );
    });

    it('offers no "No area" to a table that has none', async () => {
      openTablesPage(apiClient);

      const user = await openTableAction('Table 11', 'Move');
      await user.click(screen.getByRole('combobox', { name: 'Move to' }));

      expect(
        (await screen.findAllByRole('option')).map(
          (option) => option.textContent,
        ),
      ).toEqual(['Terrace', 'Hall']);
    });
  });

  describe('Deleting a table', () => {
    it('asks first: "Cancel" sends nothing, "Delete" deletes it once', async () => {
      openTablesPage(apiClient);

      let user = await openTableAction('Table 11', 'Delete table');
      const confirmation = screen.getByRole('alertdialog', {
        name: 'Delete table 11?',
      });
      expect(confirmation).toHaveAccessibleDescription(
        'Its QR code will stop working. No table will get number 11 again.',
      );
      await user.click(
        within(confirmation).getByRole('button', { name: 'Cancel' }),
      );
      expect(apiClient.staff.spots.delete).not.toHaveBeenCalled();

      user = await openTableAction('Table 11', 'Delete table');
      await user.click(screen.getByRole('button', { name: 'Delete' }));

      expect(apiClient.staff.spots.delete).toHaveBeenCalledTimes(1);
      expect(apiClient.staff.spots.delete).toHaveBeenCalledWith('s11');
      await waitFor(() =>
        expect(apiClient.staff.spots.list).toHaveBeenCalledTimes(2),
      );
    });
  });
});
