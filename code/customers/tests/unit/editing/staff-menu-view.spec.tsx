import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { allowedEdits, type MenuEdits } from '@/editing/edits';
import { StaffMenuView } from '@/editing/staff-menu-view';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const edits: Required<
  Pick<
    MenuEdits,
    'hideDish' | 'showDish' | 'editDish' | 'editCategory' | 'addDish'
  >
> = {
  hideDish: vi.fn(),
  showDish: vi.fn(),
  editDish: vi.fn(),
  editCategory: vi.fn(),
  addDish: vi.fn(),
};

describe('StaffMenuView', () => {
  // AC2 — the Owner's tools
  it('gives the Owner every tool: hide, show, edit, and "+ Dish"', () => {
    const allowed = new Set([
      'staffDish.hide',
      'staffDish.show',
      'staffDish.saveTexts',
      'staffCategory.saveTexts',
      'staffDish.create',
    ]);
    renderWithTexts(
      <StaffMenuView menu={staffMenu()} edits={allowedEdits(edits, allowed)} />,
      'en',
    );

    expect(
      screen.getAllByRole('button', { name: 'Hide the dish' }),
    ).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: 'Show the dish' }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Edit the dish' }),
    ).toHaveLength(3);
    expect(
      screen.getAllByRole('button', { name: 'Edit the category' }),
    ).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Dish' })).toHaveLength(2);
  });

  // AC6 — a cook shows and hides a dish, and nothing else
  it('gives a cook only hiding and showing dishes', () => {
    renderWithTexts(
      <StaffMenuView
        menu={staffMenu()}
        edits={allowedEdits(
          edits,
          new Set(['staffDish.hide', 'staffDish.show']),
        )}
      />,
      'en',
    );

    expect(
      screen.getAllByRole('button', { name: 'Hide the dish' }),
    ).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: 'Show the dish' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Edit the/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Dish' }),
    ).not.toBeInTheDocument();
  });

  it('marks a menu not published', () => {
    const menu = staffMenu();
    menu.menu.published = false;
    renderWithTexts(<StaffMenuView menu={menu} edits={{}} />, 'ru');

    expect(screen.getByText('Не опубликовано')).toBeInTheDocument();
  });

  it('puts the menu’s ✏️ beside its title', async () => {
    const editMenu = vi.fn();
    renderWithTexts(
      <StaffMenuView menu={staffMenu()} edits={{ editMenu }} />,
      'en',
    );

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Edit the menu' }));
    expect(editMenu).toHaveBeenCalledTimes(1);
  });
});
