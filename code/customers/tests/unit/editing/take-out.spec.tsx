import type { ApiResult } from '@menu-labs/shared/api';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditMode } from '@/editing/edit-mode';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));

// Every action the API has on these items, deleting and bringing back among them: edit
// mode still offers none of those (SPEC-0002, FR37).
const ownersActions = new Set([
  'staffDish.saveTexts',
  'staffCategory.saveTexts',
  'staffMenu.saveTexts',
  'staffCategoryDish.remove',
  'staffMenuCategory.remove',
  'staffDish.delete',
  'staffDish.restore',
  'staffDish.listDeleted',
  'staffCategory.delete',
  'staffCategory.restore',
  'staffCategory.listDeleted',
  'staffMenu.delete',
  'staffMenu.restore',
  'staffMenu.listDeleted',
]);

const texts = (name: string) =>
  succeeded({ texts: { hy: { name, description: null } } });

function renderMenu({
  allowed = ownersActions,
  answer = succeeded(undefined),
}: { allowed?: Set<string>; answer?: ApiResult<undefined> } = {}) {
  const fake = fakeApiClient();
  fake.staff.menus.find.mockResolvedValue(succeeded(staffMenu()));
  fake.pages.getLinks.mockResolvedValue(failed(404));
  fake.staff.dishes.getTexts.mockResolvedValue(texts('Թան'));
  fake.staff.categories.getTexts.mockResolvedValue(texts('Ըմպելիքներ'));
  fake.staff.menus.getTexts.mockResolvedValue(texts('Հիմնական մենյու'));
  fake.staff.categoryDishes.remove.mockResolvedValue(answer);
  fake.staff.menuCategories.remove.mockResolvedValue(answer);
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <EditMode
        page={{ kind: 'menu', slug: 'main' }}
        allowed={allowed}
        onDone={vi.fn()}
      />
    </WithApiClient>,
    'en',
  );
  return fake;
}

async function openDishSheet(dishName: string) {
  const card = (
    await screen.findByRole('heading', { level: 3, name: dishName })
  ).closest('article') as HTMLElement;
  const user = userEvent.setup();
  await user.click(within(card).getByRole('button', { name: 'Edit the dish' }));
  return { user, sheet: await screen.findByRole('dialog') };
}

async function openCategorySheet(categoryIndex: number) {
  await screen.findByRole('heading', { level: 3, name: 'Omelette' });
  const user = userEvent.setup();
  await user.click(
    screen.getAllByRole('button', { name: 'Edit the category' })[categoryIndex],
  );
  return { user, sheet: await screen.findByRole('dialog') };
}

describe('taking a dish out of a category', () => {
  it('says at the sheet’s bottom what it does', async () => {
    renderMenu();
    const { sheet } = await openDishSheet('Tan');

    expect(sheet).toHaveTextContent('Take out of «Drinks»');
    expect(sheet).toHaveTextContent(
      'It stays in its other categories; in none, it goes to «No category».',
    );
  });

  // AC4 — a confirmation naming the dish asks first
  it('asks first, naming the dish and the category, and calls nothing yet', async () => {
    const fake = renderMenu();
    const { user, sheet } = await openDishSheet('Tan');

    await user.click(within(sheet).getByRole('button', { name: 'Take out' }));

    const question = await screen.findByRole('alertdialog', {
      name: 'Take «Tan» out of «Drinks»?',
    });
    expect(question).toHaveAccessibleDescription(
      'It stays in its other categories; in none, it goes to «No category».',
    );
    expect(fake.staff.categoryDishes.remove).not.toHaveBeenCalled();
  });

  // AC4 — cancelled, nothing changes
  it('changes nothing when cancelled, and keeps the sheet open', async () => {
    const fake = renderMenu();
    const { user, sheet } = await openDishSheet('Tan');

    await user.click(within(sheet).getByRole('button', { name: 'Take out' }));
    const question = await screen.findByRole('alertdialog');
    await user.click(within(question).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(fake.staff.categoryDishes.remove).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('takes it out of the category it was opened in once confirmed, with nothing to bring back', async () => {
    const fake = renderMenu();
    const { user, sheet } = await openDishSheet('Tan');

    await user.click(within(sheet).getByRole('button', { name: 'Take out' }));
    const question = await screen.findByRole('alertdialog');
    await user.click(
      within(question).getByRole('button', { name: 'Take out' }),
    );

    expect(fake.staff.categoryDishes.remove).toHaveBeenCalledWith(
      'drinks',
      'tan',
    );
    expect(await screen.findByText('Taken out')).toBeInTheDocument();
    expect(fake.staff.menus.find).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Bring back' }),
    ).not.toBeInTheDocument();
  });

  it('says it could not when the API refuses', async () => {
    const fake = renderMenu({ answer: failed(500) });
    const { user, sheet } = await openDishSheet('Tan');

    await user.click(within(sheet).getByRole('button', { name: 'Take out' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Take out',
      }),
    );

    expect(
      await screen.findByText('Could not save. Try again.'),
    ).toBeInTheDocument();
    expect(fake.staff.menus.find).toHaveBeenCalledTimes(1);
  });

  it('is not offered to a person not allowed it', async () => {
    renderMenu({ allowed: new Set(['staffDish.saveTexts']) });
    const { sheet } = await openDishSheet('Tan');

    expect(
      within(sheet).queryByRole('button', { name: 'Take out' }),
    ).not.toBeInTheDocument();
  });
});

describe('taking a category out of this menu', () => {
  it('asks first, naming the category and the menu, then takes it out of this menu only', async () => {
    const fake = renderMenu();
    const { user, sheet } = await openCategorySheet(1);

    expect(sheet).toHaveTextContent(
      'It stays in its other menus; in none, it goes to «No menu».',
    );
    await user.click(within(sheet).getByRole('button', { name: 'Take out' }));
    const question = await screen.findByRole('alertdialog', {
      name: 'Take «Drinks» out of «Main menu»?',
    });
    expect(fake.staff.menuCategories.remove).not.toHaveBeenCalled();

    await user.click(
      within(question).getByRole('button', { name: 'Take out' }),
    );

    expect(fake.staff.menuCategories.remove).toHaveBeenCalledWith(
      'main',
      'drinks',
    );
    expect(await screen.findByText('Taken out')).toBeInTheDocument();
  });
});

// AC7 — nothing offers to delete, or to bring back a deleted one
describe('no deleting in edit mode', () => {
  it('offers no "Delete" in the dish’s, the category’s or the menu’s sheet, even to the Owner', async () => {
    renderMenu();
    const user = userEvent.setup();

    const dish = await openDishSheet('Tan');
    expect(
      within(dish.sheet).queryByRole('button', { name: /delete/i }),
    ).not.toBeInTheDocument();
    await user.click(
      within(dish.sheet).getByRole('button', { name: 'Cancel' }),
    );

    const category = await openCategorySheet(0);
    expect(
      within(category.sheet).queryByRole('button', { name: /delete/i }),
    ).not.toBeInTheDocument();
    await user.click(
      within(category.sheet).getByRole('button', { name: 'Cancel' }),
    );

    await user.click(screen.getByRole('button', { name: 'Edit the menu' }));
    const menuSheet = await screen.findByRole('dialog');
    expect(
      within(menuSheet).queryByRole('button', { name: /delete/i }),
    ).not.toBeInTheDocument();
  });

  it('has no "Deleted" on the edit bar', async () => {
    renderMenu();
    await screen.findByRole('heading', { level: 3, name: 'Omelette' });

    expect(
      screen.queryByRole('button', { name: /deleted/i }),
    ).not.toBeInTheDocument();
  });
});
