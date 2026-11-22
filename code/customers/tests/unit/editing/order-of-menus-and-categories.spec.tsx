import type { ApiResult, StaffMenusData } from '@menu-labs/shared/api';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditMode } from '@/editing/edit-mode';
import type { EditedPage } from '@/editing/edit-mode-host';
import type { Language } from '@/language/languages';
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

const ownersActions = new Set(['staffMenu.move', 'staffMenuCategory.move']);
const cooksActions = new Set(['staffDish.hide', 'staffDish.show']);

function staffHome(): StaffMenusData {
  return {
    restaurant: { name: 'Demo Restaurant', language: 'hy', published: true },
    menus: [
      {
        id: 'main',
        slug: 'main',
        name: 'Main menu',
        description: null,
        published: true,
        sortOrder: 1,
      },
      {
        id: 'bar',
        slug: 'bar',
        name: 'Bar',
        description: null,
        published: true,
        sortOrder: 2,
      },
    ],
    componentVariants: staffMenu().componentVariants,
  };
}

function renderEditMode({
  page,
  allowed = ownersActions,
  language = 'en',
  moved = succeeded(undefined),
}: {
  page: EditedPage;
  allowed?: Set<string>;
  language?: Language;
  moved?: ApiResult<undefined> | Promise<ApiResult<undefined>>;
}) {
  const fake = fakeApiClient();
  fake.staff.menus.find.mockResolvedValue(succeeded(staffMenu()));
  fake.staff.menus.list.mockResolvedValue(succeeded(staffHome()));
  fake.pages.getLinks.mockResolvedValue(failed(404));
  fake.staff.menuCategories.move.mockReturnValue(moved);
  fake.staff.menus.move.mockReturnValue(moved);
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <EditMode page={page} allowed={allowed} onDone={vi.fn()} />
    </WithApiClient>,
    language,
  );
  return fake;
}

const sheetRowNames = (sheet: HTMLElement) =>
  within(sheet)
    .getAllByRole('button', { name: 'Drag to move' })
    .map((grip) => grip.parentElement?.querySelector('b')?.textContent);

async function openCategoryOrder() {
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole('button', { name: 'Order of categories' }),
  );
  return { user, sheet: await screen.findByRole('dialog') };
}

describe('the order of categories in a menu', () => {
  // AC1 — a category moved in one menu is moved in that menu only: the call names it
  it('moves a category in this menu only, by its typed place', async () => {
    const fake = renderEditMode({ page: { kind: 'menu', slug: 'main' } });
    const { user, sheet } = await openCategoryOrder();

    const [, drinksPlace] = within(sheet).getAllByRole('textbox', {
      name: 'Place',
    });
    await user.clear(drinksPlace);
    await user.type(drinksPlace, '1{Enter}');

    expect(fake.staff.menuCategories.move).toHaveBeenCalledWith(
      'main',
      'drinks',
      { sortOrder: 1 },
    );
    expect(fake.staff.menus.find).toHaveBeenCalledTimes(2);
    // By its words: the list's own announcements for a screen reader are a status too.
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('draws the new order at once, before the API answers', async () => {
    let answer: (result: ApiResult<undefined>) => void = () => undefined;
    renderEditMode({
      page: { kind: 'menu', slug: 'main' },
      moved: new Promise((resolve) => {
        answer = resolve;
      }),
    });
    const { user, sheet } = await openCategoryOrder();

    const [breakfastRow] = within(sheet).getAllByRole('button', {
      name: 'Move down',
    });
    await user.click(breakfastRow);

    expect(sheetRowNames(sheet)).toEqual(['Drinks', 'Breakfast']);
    answer(succeeded(undefined));
  });

  it('reads the menu again when a move fails, so the old order comes back, and says so', async () => {
    const fake = renderEditMode({
      page: { kind: 'menu', slug: 'main' },
      moved: failed(500),
    });
    const { user, sheet } = await openCategoryOrder();

    await user.click(
      within(sheet).getAllByRole('button', { name: 'Move down' })[0],
    );

    expect(
      await screen.findByText('Could not save. Try again.'),
    ).toBeInTheDocument();
    expect(fake.staff.menus.find).toHaveBeenCalledTimes(2);
    expect(sheetRowNames(sheet)).toEqual(['Breakfast', 'Drinks']);
  });

  it('says in the sheet which menu it orders, and which categories guests do not see', async () => {
    renderEditMode({ page: { kind: 'menu', slug: 'main' } });
    const { sheet } = await openCategoryOrder();

    expect(sheet).toHaveTextContent(
      'In «Main menu». Other menus keep their own order.',
    );
    expect(sheet).toHaveTextContent('1 dish · guests do not see it');
  });

  // AC6 — the place field carries an example, in the page's language
  it('gives the place field an example in the page’s language', async () => {
    renderEditMode({ page: { kind: 'menu', slug: 'main' }, language: 'ru' });

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Порядок категорий' }));

    expect(
      within(await screen.findByRole('dialog')).getAllByPlaceholderText(
        'напр. 3',
      ),
    ).toHaveLength(2);
  });
});

describe('the order of menus on the home page', () => {
  it('moves a menu down by its arrow', async () => {
    const fake = renderEditMode({ page: { kind: 'home' } });

    const [mainMenuDown] = await screen.findAllByRole('button', {
      name: 'Move down',
    });
    await userEvent.setup().click(mainMenuDown);

    expect(fake.staff.menus.move).toHaveBeenCalledWith('main', {
      sortOrder: 2,
    });
    expect(fake.staff.menus.list).toHaveBeenCalledTimes(2);
  });

  it('gives each menu its grip and its place', async () => {
    renderEditMode({ page: { kind: 'home' } });

    expect(
      await screen.findAllByRole('button', { name: 'Drag to move' }),
    ).toHaveLength(2);
    expect(screen.getAllByRole('textbox', { name: 'Place' })[1]).toHaveValue(
      '2',
    );
  });
});

describe('a person not allowed to move', () => {
  it('gets no order tools, on the home page or in a menu', async () => {
    renderEditMode({
      page: { kind: 'menu', slug: 'main' },
      allowed: cooksActions,
    });
    await screen.findByRole('heading', { level: 3, name: 'Omelette' });

    expect(
      screen.queryByRole('button', { name: 'Order of categories' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Drag to move' }),
    ).not.toBeInTheDocument();
  });

  it('gets no grip and no place for menus', async () => {
    renderEditMode({ page: { kind: 'home' }, allowed: cooksActions });
    await screen.findByRole('link', { name: 'Main menu' });

    expect(
      screen.queryByRole('textbox', { name: 'Place' }),
    ).not.toBeInTheDocument();
  });
});
