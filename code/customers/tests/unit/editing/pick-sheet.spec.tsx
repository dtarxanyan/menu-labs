import type { StaffCategory, StaffDish } from '@menu-labs/shared/api';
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

const ownersActions = new Set([
  'staffDish.create',
  'staffDish.list',
  'staffCategoryDish.add',
  'staffCategory.create',
  'staffCategory.list',
  'staffMenuCategory.add',
]);

const dish = (
  id: string,
  name: string,
  categories: { id: string; name: string }[],
): StaffDish => ({ id, name, price: 900, shown: true, categories });

// Every dish not deleted: Tan is in Drinks already; Khachapuri is in another category;
// Lahmajo is in none.
const allDishes: StaffDish[] = [
  dish('tan', 'Tan', [{ id: 'drinks', name: 'Drinks' }]),
  dish('khachapuri', 'Khachapuri', [{ id: 'bakery', name: 'Bakery' }]),
  dish('lahmajo', 'Lahmajo', []),
];

const category = (
  id: string,
  name: string,
  menus: { id: string; slug: string; name: string }[],
): StaffCategory => ({ id, name, shown: true, timeWindow: null, menus });

// Breakfast and Drinks are in Main menu already; Salads is in Bar; Soups in none.
const allCategories: StaffCategory[] = [
  category('breakfast', 'Breakfast', [
    { id: 'main', slug: 'main', name: 'Main menu' },
  ]),
  category('drinks', 'Drinks', [
    { id: 'main', slug: 'main', name: 'Main menu' },
  ]),
  category('salads', 'Salads', [{ id: 'bar', slug: 'bar', name: 'Bar' }]),
  category('soups', 'Soups', []),
];

function renderMenu(allowed = ownersActions) {
  const fake = fakeApiClient();
  fake.staff.menus.find.mockResolvedValue(succeeded(staffMenu()));
  fake.pages.getLinks.mockResolvedValue(failed(404));
  fake.staff.dishes.list.mockImplementation(
    async (filter: { inCategory?: boolean } = {}) =>
      succeeded({
        dishes: filter.inCategory === false ? [] : allDishes,
      }),
  );
  fake.staff.categories.list.mockImplementation(
    async (filter: { inMenu?: boolean } = {}) =>
      succeeded({
        categories: filter.inMenu === false ? [] : allCategories,
      }),
  );
  fake.staff.dishes.getTexts.mockResolvedValue(
    succeeded({ texts: { hy: { name: '', description: null } } }),
  );
  fake.staff.categoryDishes.add.mockResolvedValue(succeeded(undefined));
  fake.staff.menuCategories.add.mockResolvedValue(succeeded(undefined));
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

async function openDishPick() {
  await screen.findByRole('heading', { level: 3, name: 'Omelette' });
  const user = userEvent.setup();
  // The second category's "+ Dish": Drinks.
  await user.click(screen.getAllByRole('button', { name: 'Dish' })[1]);
  const sheet = await screen.findByRole('dialog', { name: 'Add a dish' });
  await within(sheet).findByText('Khachapuri');
  return { user, sheet };
}

describe('"+ Dish": a new one, or one already made', () => {
  it('lists every dish not here — of another category, or of none — and leaves out those here', async () => {
    const fake = renderMenu();
    const { sheet } = await openDishPick();

    expect(fake.staff.dishes.list).toHaveBeenCalledWith();
    expect(sheet).toHaveTextContent('Into «Drinks»');
    expect(within(sheet).getByText('Khachapuri')).toBeInTheDocument();
    expect(within(sheet).getByText('900 ֏ · Bakery')).toBeInTheDocument();
    expect(within(sheet).getByText('Lahmajo')).toBeInTheDocument();
    expect(within(sheet).getByText('900 ֏ · No category')).toBeInTheDocument();
    expect(within(sheet).queryByText('Tan')).not.toBeInTheDocument();
  });

  it('finds a dish by its name, whatever the letters’ case', async () => {
    renderMenu();
    const { user, sheet } = await openDishPick();

    await user.type(
      within(sheet).getByRole('searchbox', {
        name: 'Or pick one already made',
      }),
      'KHACHA',
    );

    expect(within(sheet).getByText('Khachapuri')).toBeInTheDocument();
    expect(within(sheet).queryByText('Lahmajo')).not.toBeInTheDocument();

    await user.type(within(sheet).getByRole('searchbox'), 'zzz');
    expect(within(sheet).getByText('Nothing found.')).toBeInTheDocument();
  });

  it('puts the one picked in, last, once confirmed', async () => {
    const fake = renderMenu();
    const { user, sheet } = await openDishPick();

    await user.click(
      within(sheet).getByRole('button', { name: 'Add: Lahmajo' }),
    );
    const question = await screen.findByRole('alertdialog', {
      name: 'Put «Lahmajo» into «Drinks»?',
    });
    expect(fake.staff.categoryDishes.add).not.toHaveBeenCalled();
    await user.click(within(question).getByRole('button', { name: 'Put in' }));

    expect(fake.staff.categoryDishes.add).toHaveBeenCalledWith(
      'drinks',
      'lahmajo',
    );
    expect(fake.staff.menus.find).toHaveBeenCalledTimes(2);
    expect(
      screen.queryByRole('dialog', { name: 'Add a dish' }),
    ).not.toBeInTheDocument();
  });

  it('opens "New dish" from it, and "Back" returns with the search as it was', async () => {
    renderMenu();
    const { user, sheet } = await openDishPick();
    await user.type(within(sheet).getByRole('searchbox'), 'lah');

    await user.click(within(sheet).getByRole('button', { name: /New dish/ }));
    const newDish = await screen.findByRole('dialog', { name: 'New dish' });
    await user.click(within(newDish).getByRole('button', { name: 'Back' }));

    const again = await screen.findByRole('dialog', { name: 'Add a dish' });
    expect(within(again).getByRole('searchbox')).toHaveValue('lah');
    expect(within(again).getByText('Lahmajo')).toBeInTheDocument();
  });

  it('offers no "New dish" to a person who may not create one', async () => {
    const allowed = new Set(ownersActions);
    allowed.delete('staffDish.create');
    renderMenu(allowed);
    const { sheet } = await openDishPick();

    expect(
      within(sheet).queryByRole('button', { name: /New dish/ }),
    ).not.toBeInTheDocument();
  });

  it('opens the new dish’s sheet at once, with no "Back", where nothing can be picked', async () => {
    renderMenu(new Set(['staffDish.create']));
    await screen.findByRole('heading', { level: 3, name: 'Omelette' });

    await userEvent
      .setup()
      .click(screen.getAllByRole('button', { name: 'Dish' })[1]);

    const newDish = await screen.findByRole('dialog', { name: 'New dish' });
    expect(
      within(newDish).queryByRole('button', { name: 'Back' }),
    ).not.toBeInTheDocument();
  });
});

describe('"+ Category": a new one, or one already made', () => {
  it('lists the categories of other menus and of none, and puts the one picked in once confirmed', async () => {
    const fake = renderMenu();
    await screen.findByRole('heading', { level: 3, name: 'Omelette' });
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Category' }));
    const sheet = await screen.findByRole('dialog', {
      name: 'Add a category',
    });
    await within(sheet).findByText('Salads');

    expect(within(sheet).getByText('In menus: Bar')).toBeInTheDocument();
    expect(within(sheet).getByText('No menu')).toBeInTheDocument();
    expect(within(sheet).queryByText('Drinks')).not.toBeInTheDocument();

    await user.click(within(sheet).getByRole('button', { name: 'Add: Soups' }));
    await user.click(
      within(
        await screen.findByRole('alertdialog', {
          name: 'Put «Soups» into «Main menu»?',
        }),
      ).getByRole('button', { name: 'Put in' }),
    );

    expect(fake.staff.menuCategories.add).toHaveBeenCalledWith('main', 'soups');
  });
});
