import type { StaffSpotsData } from '@menu-labs/shared/api';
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
const success = { outcome: 'success', data: undefined } as const;

async function deleteArea(areaName: string) {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: `Actions: ${areaName}` }),
  );
  await user.click(
    await screen.findByRole('menuitem', { name: 'Delete area' }),
  );
  return user;
}

async function moveTo(
  user: ReturnType<typeof userEvent.setup>,
  areaName: string,
) {
  await user.click(screen.getByRole('combobox', { name: 'Move to' }));
  await user.click(await screen.findByRole('option', { name: areaName }));
}

describe('TablesPage — deleting an area', () => {
  beforeEach(() => {
    rememberedLanguage('en');
    answerTablesReads(apiClient);
    apiClient.staff.areas.moveSpots.mockResolvedValue(success);
    apiClient.staff.areas.delete.mockResolvedValue(success);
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

  // AC2 — an empty area: only the confirmation, not where its tables go
  it('asks only to confirm an empty area, and deletes it once confirmed', async () => {
    openTablesPage(apiClient);

    let user = await deleteArea('Terrace');
    const confirmation = screen.getByRole('alertdialog', {
      name: 'Delete area «Terrace»?',
    });
    expect(confirmation).toHaveAccessibleDescription('The area has no tables.');
    expect(within(confirmation).queryByRole('combobox')).toBeNull();
    await user.click(
      within(confirmation).getByRole('button', { name: 'Cancel' }),
    );
    expect(apiClient.staff.areas.delete).not.toHaveBeenCalled();

    user = await deleteArea('Terrace');
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(apiClient.staff.areas.delete).toHaveBeenCalledTimes(1);
    expect(apiClient.staff.areas.delete).toHaveBeenCalledWith('terrace');
    expect(apiClient.staff.areas.moveSpots).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(apiClient.staff.spots.list).toHaveBeenCalledTimes(2),
    );
  });

  // AC2 — where to, then once about their menus, then the list shows them there
  it('asks where the tables go, then once about their menus, and moves them before deleting', async () => {
    openTablesPage(apiClient);

    const user = await deleteArea('Hall');
    const whereTo = screen.getByRole('dialog', { name: 'Delete area «Hall»' });
    expect(whereTo).toHaveAccessibleDescription(
      'The area has 3 tables. Where should they go? Their QR codes and numbers stay the same.',
    );
    await moveTo(user, 'No area');
    await user.click(within(whereTo).getByRole('button', { name: 'Next' }));

    const question = await screen.findByRole('alertdialog', {
      name: 'Delete area «Hall»',
    });
    // Tables 1 and 10 have their own; "No area" has no menu: keep or remove.
    expect(question).toHaveAccessibleDescription(
      '2 of them have menus of their own. Where you are moving them there is no menu. Keep those menus or remove them?',
    );
    expect(apiClient.staff.areas.moveSpots).not.toHaveBeenCalled();

    // What the API stores after: the three tables with no area.
    const afterDeleting: StaffSpotsData = {
      areas: [spotsList.areas[0]],
      spotsWithoutArea: [
        ...spotsList.areas[1].spots.map((spot) => ({
          ...spot,
          menu: null,
          menuFrom: null,
        })),
        ...spotsList.spotsWithoutArea,
      ],
    };
    apiClient.staff.spots.list.mockResolvedValue({
      outcome: 'success',
      data: afterDeleting,
    });
    await user.click(within(question).getByRole('button', { name: 'Remove' }));

    expect(apiClient.staff.areas.moveSpots).toHaveBeenCalledWith('hall', {
      areaId: null,
      keepOwnMenus: false,
    });
    expect(apiClient.staff.areas.delete).toHaveBeenCalledWith('hall');
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Hall' })).toBeNull(),
    );
    expect(
      within(screen.getByRole('region', { name: 'No area' })).getByText(
        'Table 10',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('offers to keep or take the chosen area’s menu, naming it', async () => {
    apiClient.staff.spots.list.mockResolvedValue({
      outcome: 'success',
      data: {
        ...spotsList,
        areas: [{ ...spotsList.areas[0], menu: main }, spotsList.areas[1]],
      },
    });
    openTablesPage(apiClient);

    const user = await deleteArea('Hall');
    // The first other area is chosen to start with.
    expect(screen.getByRole('combobox', { name: 'Move to' })).toHaveTextContent(
      'Terrace',
    );
    await user.click(screen.getByRole('button', { name: 'Next' }));

    const question = await screen.findByRole('alertdialog');
    expect(question).toHaveAccessibleDescription(
      '2 of them have menus of their own. Keep those menus, or take the menu of area «Terrace» («Main»)?',
    );
    await user.click(
      within(question).getByRole('button', { name: 'Keep their own' }),
    );

    expect(apiClient.staff.areas.moveSpots).toHaveBeenCalledWith('hall', {
      areaId: 'terrace',
      keepOwnMenus: true,
    });
  });

  it('asks nothing about menus when no table has one of its own', async () => {
    apiClient.staff.spots.list.mockResolvedValue({
      outcome: 'success',
      data: {
        ...spotsList,
        areas: [
          spotsList.areas[0],
          {
            ...spotsList.areas[1],
            spots: spotsList.areas[1].spots.map((spot) => ({
              ...spot,
              menu: main,
              menuFrom: 'area' as const,
            })),
          },
        ],
      },
    });
    openTablesPage(apiClient);

    const user = await deleteArea('Hall');
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(apiClient.staff.areas.delete).toHaveBeenCalledWith('hall'),
    );
    expect(apiClient.staff.areas.moveSpots).toHaveBeenCalledWith('hall', {
      areaId: 'terrace',
      keepOwnMenus: true,
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('says so when a table was added meanwhile, and reads the list again', async () => {
    apiClient.staff.areas.delete.mockResolvedValue({
      outcome: 'error',
      statusCode: 409,
      message: 'areaHasSpots',
    });
    openTablesPage(apiClient);

    const user = await deleteArea('Terrace');
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Someone has just added a table to this area.',
    );
    await waitFor(() =>
      expect(apiClient.staff.spots.list).toHaveBeenCalledTimes(2),
    );
  });

  it('reads the list again when the tables moved but the area was not deleted', async () => {
    apiClient.staff.areas.delete.mockResolvedValue({
      outcome: 'networkFailure',
    });
    openTablesPage(apiClient);

    const user = await deleteArea('Hall');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    const question = await screen.findByRole('alertdialog');
    await user.click(
      within(question).getByRole('button', { name: 'Take the area menu' }),
    );

    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    expect(apiClient.staff.areas.moveSpots).toHaveBeenCalledTimes(1);
    // The tables have moved: the list shows where they are now.
    await waitFor(() =>
      expect(apiClient.staff.spots.list).toHaveBeenCalledTimes(2),
    );
  });

  it('shows the error in the question when the move or the delete fails', async () => {
    apiClient.staff.areas.moveSpots.mockResolvedValue({
      outcome: 'networkFailure',
    });
    openTablesPage(apiClient);

    const user = await deleteArea('Hall');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    const question = await screen.findByRole('alertdialog');
    await user.click(
      within(question).getByRole('button', {
        name: 'Take the area menu',
      }),
    );

    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    expect(apiClient.staff.areas.delete).not.toHaveBeenCalled();
  });
});
