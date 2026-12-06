import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createFakeApiClient } from '../../support/fake-api-client';
import { rememberedLanguage } from '../../support/render-in-admin';
import {
  answerTablesReads,
  main,
  openTablesPage,
  spotsList,
} from '../../support/tables-data';

const apiClient = createFakeApiClient();

async function openAreaAction(areaName: string, actionName: string) {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: `Actions: ${areaName}` }),
  );
  await user.click(await screen.findByRole('menuitem', { name: actionName }));
  return user;
}

async function chooseMenu(
  user: ReturnType<typeof userEvent.setup>,
  menuName: string,
) {
  await user.click(screen.getByRole('combobox', { name: 'Menu' }));
  await user.click(await screen.findByRole('option', { name: menuName }));
}

describe('TablesPage — areas', () => {
  beforeEach(() => {
    rememberedLanguage('en');
    answerTablesReads(apiClient);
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

  // AC1 — create "Terrace" with a menu; the list is read again
  it('creates an area with its name and menu, then reads the list again', async () => {
    apiClient.staff.areas.create.mockResolvedValue({
      outcome: 'success',
      data: { id: 'new-area' },
    });
    openTablesPage(apiClient);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Add area' }));
    const dialog = screen.getByRole('dialog', { name: 'New area' });
    // No menu until one is chosen; an unpublished one is marked so.
    expect(
      within(dialog).getByRole('combobox', { name: 'Menu' }),
    ).toHaveTextContent('No menu');
    await user.type(
      within(dialog).getByRole('textbox', { name: 'Name' }),
      'Terrace',
    );
    await user.click(within(dialog).getByRole('combobox', { name: 'Menu' }));
    expect(
      await screen.findByRole('option', { name: 'Breakfast (not published)' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'Main' }));
    expect(
      await within(dialog).findByRole('combobox', { name: 'Menu' }),
    ).toHaveTextContent('Main');
    await user.click(within(dialog).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(apiClient.staff.areas.create).toHaveBeenCalledWith({
      name: 'Terrace',
      menuId: 'main',
    });
    expect(apiClient.staff.spots.list).toHaveBeenCalledTimes(2);
  });

  // AC7 — the number left empty: no table is made
  it('creates an area with no menu and no tables, sending neither', async () => {
    apiClient.staff.areas.create.mockResolvedValue({
      outcome: 'success',
      data: { id: 'new-area' },
    });
    openTablesPage(apiClient);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Add area' }));
    expect(
      screen.getByRole('spinbutton', { name: 'Tables in it' }),
    ).toHaveValue(null);
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Bar zone');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(apiClient.staff.areas.create).toHaveBeenCalledWith({
      name: 'Bar zone',
    });
    expect(apiClient.staff.spots.create).not.toHaveBeenCalled();
  });

  describe('with tables in it', () => {
    async function createBarZoneWith(spotCount: string) {
      openTablesPage(apiClient);
      const user = userEvent.setup();
      await user.click(await screen.findByRole('button', { name: 'Add area' }));
      await user.type(
        screen.getByRole('textbox', { name: 'Name' }),
        'Bar zone',
      );
      await user.type(
        screen.getByRole('spinbutton', { name: 'Tables in it' }),
        spotCount,
      );
      await user.click(screen.getByRole('button', { name: 'Create' }));
    }

    beforeEach(() => {
      apiClient.staff.areas.create.mockResolvedValue({
        outcome: 'success',
        data: { id: 'bar-zone' },
      });
    });

    // AC7 — after table 10, "Bar zone" with 3 tables lists 11 to 13
    it('makes the area, then its tables in it, and the list shows them', async () => {
      apiClient.staff.spots.create.mockResolvedValue({
        outcome: 'success',
        data: {
          spots: [11, 12, 13].map((number) => ({
            id: `new-${number}`,
            number,
          })),
        },
      });
      apiClient.staff.spots.list
        .mockResolvedValueOnce({ outcome: 'success', data: spotsList })
        .mockResolvedValue({
          outcome: 'success',
          data: {
            ...spotsList,
            areas: [
              ...spotsList.areas,
              {
                id: 'bar-zone',
                name: 'Bar zone',
                menu: null,
                spots: [11, 12, 13].map((number) => ({
                  id: `new-${number}`,
                  number,
                  menu: null,
                  menuFrom: null,
                })),
              },
            ],
          },
        });

      await createBarZoneWith('3');

      const barZone = await screen.findByRole('region', { name: 'Bar zone' });
      expect(
        within(barZone)
          .getAllByRole('listitem')
          .map((row) => row.firstElementChild?.textContent),
      ).toEqual(['Table 11', 'Table 12', 'Table 13']);
      expect(apiClient.staff.areas.create).toHaveBeenCalledWith({
        name: 'Bar zone',
      });
      // No menu of their own: they open the area's.
      expect(apiClient.staff.spots.create).toHaveBeenCalledWith({
        quantity: 3,
        areaId: 'bar-zone',
      });
    });

    it.each([['0'], ['101'], ['2.5']])(
      'refuses %s tables in the browser, sending nothing',
      async (spotCount) => {
        await createBarZoneWith(spotCount);

        expect(
          await screen.findByText('Enter a whole number from 1 to 100'),
        ).toBeInTheDocument();
        expect(apiClient.staff.areas.create).not.toHaveBeenCalled();
      },
    );

    it('keeps the area when its tables are not added, closes the form and says so', async () => {
      apiClient.staff.spots.create.mockResolvedValue({
        outcome: 'error',
        statusCode: 409,
        message: 'spotNumbersTaken',
      });

      await createBarZoneWith('3');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The area «Bar zone» is created, but its tables were not added. Add them with “⋯”, “Add tables here”.',
      );
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(apiClient.staff.areas.create).toHaveBeenCalledTimes(1);
    });
  });

  // AC1 — renamed "Garden" with a menu, the list shows it
  it('renames an area and sets its menu; the list then shows them', async () => {
    apiClient.staff.areas.rename.mockResolvedValue({
      outcome: 'success',
      data: undefined,
    });
    apiClient.staff.areas.setMenu.mockResolvedValue({
      outcome: 'success',
      data: undefined,
    });
    openTablesPage(apiClient);

    let user = await openAreaAction('Terrace', 'Rename');
    const nameField = screen.getByRole('textbox', { name: 'Name' });
    expect(nameField).toHaveValue('Terrace');
    // Tables are added to an area that exists through "Add tables here".
    expect(
      screen.queryByRole('spinbutton', { name: 'Tables in it' }),
    ).toBeNull();
    await user.clear(nameField);
    await user.type(nameField, 'Garden');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(apiClient.staff.areas.rename).toHaveBeenCalledWith('terrace', {
      name: 'Garden',
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    // What the API stores now: "Garden", with the menu "Main".
    apiClient.staff.spots.list.mockResolvedValue({
      outcome: 'success',
      data: {
        ...spotsList,
        areas: [
          { id: 'terrace', name: 'Garden', menu: main, spots: [] },
          spotsList.areas[1],
        ],
      },
    });
    user = await openAreaAction('Terrace', 'Area menu');
    expect(
      screen.getByRole('dialog', { name: 'Menu of area «Terrace»' }),
    ).toBeInTheDocument();
    // Its menu is deleted: shown as the choice, marked so, not offered again.
    expect(screen.getByRole('combobox', { name: 'Menu' })).toHaveTextContent(
      'Old terrace (deleted)',
    );
    await chooseMenu(user, 'Main');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(apiClient.staff.areas.setMenu).toHaveBeenCalledWith('terrace', {
      menuId: 'main',
    });
    const garden = await screen.findByRole('region', { name: 'Garden' });
    expect(
      within(garden).getByRole('link', { name: 'Main' }),
    ).toBeInTheDocument();
  });

  it('sends nothing when "Save" is pressed with the menu unchanged, a deleted one kept', async () => {
    openTablesPage(apiClient);

    const user = await openAreaAction('Terrace', 'Area menu');
    await user.click(screen.getByRole('combobox', { name: 'Menu' }));
    expect(
      await screen.findByRole('option', { name: 'Old terrace (deleted)' }),
    ).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(apiClient.staff.areas.setMenu).not.toHaveBeenCalled();
    expect(apiClient.staff.areas.removeMenu).not.toHaveBeenCalled();
  });

  it('removes an area’s menu when "No menu" is chosen', async () => {
    apiClient.staff.areas.removeMenu.mockResolvedValue({
      outcome: 'success',
      data: undefined,
    });
    openTablesPage(apiClient);

    const user = await openAreaAction('Hall', 'Area menu');
    expect(screen.getByRole('combobox', { name: 'Menu' })).toHaveTextContent(
      'Main',
    );
    await chooseMenu(user, 'No menu');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(apiClient.staff.areas.removeMenu).toHaveBeenCalledWith('hall');
    expect(apiClient.staff.areas.setMenu).not.toHaveBeenCalled();
  });

  // AC1 — a second "Garden" is refused, and says so under the name
  it('shows that the name is taken under the name, and keeps the form open', async () => {
    apiClient.staff.areas.create.mockResolvedValue({
      outcome: 'error',
      statusCode: 409,
      message: 'areaNameTaken',
    });
    openTablesPage(apiClient);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Add area' }));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Garden');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    expect(
      await screen.findByText(
        'An area with this name already exists. Choose another name.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(
      screen.getByRole('dialog', { name: 'New area' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('refuses an empty name and a name with signs it may not have, sending nothing', async () => {
    openTablesPage(apiClient);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Add area' }));
    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Required')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Hall <b>');
    await user.click(screen.getByRole('button', { name: 'Create' }));
    expect(
      await screen.findByText(/^Use Armenian, Russian or Latin letters/),
    ).toBeInTheDocument();
    expect(apiClient.staff.areas.create).not.toHaveBeenCalled();
  });

  it('cannot be sent twice while it is being sent', async () => {
    apiClient.staff.areas.create.mockReturnValue(new Promise(() => undefined));
    openTablesPage(apiClient);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Add area' }));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Terrace');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled();
  });

  it('says someone changed it meanwhile, and reads the list again', async () => {
    apiClient.staff.areas.rename.mockResolvedValue({
      outcome: 'error',
      statusCode: 404,
      message: 'notFound',
    });
    openTablesPage(apiClient);

    const user = await openAreaAction('Hall', 'Rename');
    await user.type(screen.getByRole('textbox', { name: 'Name' }), ' 2');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Someone has just changed or deleted this.',
    );
    await waitFor(() =>
      expect(apiClient.staff.spots.list).toHaveBeenCalledTimes(2),
    );
  });

  it('closes the form on "Cancel", sending nothing', async () => {
    openTablesPage(apiClient);

    const user = await openAreaAction('Hall', 'Rename');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(apiClient.staff.areas.rename).not.toHaveBeenCalled();
  });
});
