import type {
  StaffCategory,
  StaffDish,
  StaffMenuData,
} from '@menu-labs/shared/api';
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
  'staffCategory.list',
  'staffDish.list',
  'staffMenuCategory.add',
  'staffCategoryDish.add',
]);

// "Salads" was taken out of its only menu; "Lahmajo" out of its only category.
const salads: StaffCategory = {
  id: 'salads',
  name: 'Salads',
  shown: true,
  timeWindow: null,
  menus: [],
};
const lahmajo: StaffDish = {
  id: 'lahmajo',
  name: 'Lahmajo',
  price: 900,
  shown: true,
  categories: [],
};

function renderMenu({
  allowed = ownersActions,
  categoriesOutside = [salads],
  dishesOutside = [lahmajo],
  menu = staffMenu(),
}: {
  menu?: StaffMenuData;
  allowed?: Set<string>;
  categoriesOutside?: StaffCategory[];
  dishesOutside?: StaffDish[];
} = {}) {
  const fake = fakeApiClient();
  fake.staff.menus.find.mockResolvedValue(succeeded(menu));
  fake.pages.getLinks.mockResolvedValue(failed(404));
  fake.staff.categories.list.mockResolvedValue(
    succeeded({ categories: categoriesOutside }),
  );
  fake.staff.dishes.list.mockResolvedValue(
    succeeded({ dishes: dishesOutside }),
  );
  fake.staff.menuCategories.add.mockResolvedValue(succeeded(undefined));
  fake.staff.categoryDishes.add.mockResolvedValue(succeeded(undefined));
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

describe('"No menu" and "No category"', () => {
  it('reads what is in none with the menu, and shows it at the page’s end', async () => {
    const fake = renderMenu();

    const noMenu = await screen.findByRole('region', { name: /No menu/ });
    const noCategory = screen.getByRole('region', { name: /No category/ });

    expect(fake.staff.categories.list).toHaveBeenCalledWith({ inMenu: false });
    expect(fake.staff.dishes.list).toHaveBeenCalledWith({ inCategory: false });
    expect(within(noMenu).getByText('Salads')).toBeInTheDocument();
    expect(within(noCategory).getByText('Lahmajo')).toBeInTheDocument();
    // The page's text is matched with its no-break space read as a plain one.
    expect(within(noCategory).getByText('900 ֏')).toBeInTheDocument();
  });

  it('shows neither when nothing is outside', async () => {
    renderMenu({ categoriesOutside: [], dishesOutside: [] });
    await screen.findByRole('heading', { level: 3, name: 'Omelette' });

    expect(
      screen.queryByRole('region', { name: /No menu/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: /No category/ }),
    ).not.toBeInTheDocument();
  });

  it('reads and shows neither to a person who may not put them back', async () => {
    const fake = renderMenu({ allowed: new Set(['staffDish.hide']) });
    await screen.findByRole('heading', { level: 3, name: 'Omelette' });

    expect(fake.staff.categories.list).not.toHaveBeenCalled();
    expect(fake.staff.dishes.list).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('region', { name: /No menu/ }),
    ).not.toBeInTheDocument();
  });

  // AC5 — a category taken out of its only menu is under "No menu" and can be put in
  it('puts a category into this menu once confirmed, and reads the page again', async () => {
    const fake = renderMenu();
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Into this menu: Salads' }),
    );
    const question = await screen.findByRole('alertdialog', {
      name: 'Put «Salads» into «Main menu»?',
    });
    expect(question).toHaveAccessibleDescription('It goes last.');
    expect(fake.staff.menuCategories.add).not.toHaveBeenCalled();

    await user.click(within(question).getByRole('button', { name: 'Put in' }));

    expect(fake.staff.menuCategories.add).toHaveBeenCalledWith(
      'main',
      'salads',
    );
    expect(fake.staff.menus.find).toHaveBeenCalledTimes(2);
    expect(fake.staff.categories.list).toHaveBeenCalledTimes(2);
  });

  it('asks which of this menu’s categories, then puts the dish in once confirmed', async () => {
    const fake = renderMenu();
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Into a category: Lahmajo' }),
    );
    const sheet = await screen.findByRole('dialog', {
      name: 'Into which category?',
    });
    expect(sheet).toHaveTextContent(
      '«Lahmajo» — the categories of «Main menu». It goes last.',
    );
    // Drinks holds a hidden dish and a seen one: the guest sees one.
    expect(
      within(sheet).getByRole('button', { name: /Drinks/ }),
    ).toHaveTextContent('1 dish');
    await user.click(within(sheet).getByRole('button', { name: /Drinks/ }));

    const question = await screen.findByRole('alertdialog', {
      name: 'Put «Lahmajo» into «Drinks»?',
    });
    await user.click(within(question).getByRole('button', { name: 'Put in' }));

    expect(fake.staff.categoryDishes.add).toHaveBeenCalledWith(
      'drinks',
      'lahmajo',
    );
    expect(fake.staff.dishes.list).toHaveBeenCalledTimes(2);
  });

  it('puts nothing in when the question is cancelled', async () => {
    const fake = renderMenu();
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Into this menu: Salads' }),
    );
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Cancel',
      }),
    );

    expect(fake.staff.menuCategories.add).not.toHaveBeenCalled();
  });

  it('says so when this menu has no category to put the dish into', async () => {
    renderMenu({ menu: { ...staffMenu(), categories: [] } });
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: 'Into a category: Lahmajo' }),
    );

    expect(
      await screen.findByText('This menu has no categories yet.'),
    ).toBeInTheDocument();
  });

  it('keeps showing what it last read when a list cannot be read again', async () => {
    const fake = renderMenu();
    const user = userEvent.setup();
    await screen.findByRole('region', { name: /No category/ });
    fake.staff.dishes.list.mockResolvedValue(failed(500));

    await user.click(
      await screen.findByRole('button', { name: 'Into this menu: Salads' }),
    );
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Put in',
      }),
    );

    expect(fake.staff.dishes.list).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('region', { name: /No category/ }),
    ).toHaveTextContent('Lahmajo');
  });
});
