import type { StaffMenusData } from '@menu-labs/shared/api';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditMode } from '@/editing/edit-mode';
import { goToAddress } from '@/editing/go-to-address';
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
  'staffDish.hide',
  'staffDish.show',
  'staffCategory.hide',
  'staffCategory.show',
  'staffMenu.publish',
  'staffRestaurant.publish',
]);
const links = succeeded({
  partner: { homeUrl: '', signUpUrl: '', signInUrl: '' },
  restaurant: { homeUrl: '', adminUrl: '', signInUrl: 'http://sso.example' },
});

function renderMenu(answer: unknown = succeeded(undefined)) {
  const fake = fakeApiClient();
  fake.staff.menus.find.mockResolvedValue(succeeded(staffMenu()));
  fake.pages.getLinks.mockResolvedValue(links);
  for (const call of [
    fake.staff.dishes.hide,
    fake.staff.dishes.show,
    fake.staff.categories.hide,
    fake.staff.menus.unpublish,
  ]) {
    call.mockResolvedValue(answer);
  }
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <EditMode
        page={{ kind: 'menu', slug: 'main' }}
        allowed={ownersActions}
        onDone={vi.fn()}
      />
    </WithApiClient>,
    'en',
  );
  return fake;
}

const cardOf = async (dishName: string) =>
  (await screen.findByRole('heading', { level: 3, name: dishName })).closest(
    'article',
  ) as HTMLElement;

describe('showing, hiding and publishing', () => {
  afterEach(() => {
    vi.mocked(goToAddress).mockReset();
  });

  // AC2, AC6 — hide a dish: saved at once, the menu read again, "Saved"
  it('hides a dish and reads the menu again', async () => {
    const fake = renderMenu();
    const omelette = await cardOf('Omelette');

    await userEvent
      .setup()
      .click(within(omelette).getByRole('button', { name: 'Hide the dish' }));

    expect(fake.staff.dishes.hide).toHaveBeenCalledWith('omelette');
    expect(fake.staff.menus.find).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
  });

  it('shows a hidden dish again', async () => {
    const fake = renderMenu();
    const water = await cardOf('Mineral water');

    await userEvent
      .setup()
      .click(within(water).getByRole('button', { name: 'Show the dish' }));

    expect(fake.staff.dishes.show).toHaveBeenCalledWith('water');
  });

  it('hides a category', async () => {
    const fake = renderMenu();
    await cardOf('Omelette');

    await userEvent
      .setup()
      .click(screen.getAllByRole('button', { name: 'Hide the category' })[0]);

    expect(fake.staff.categories.hide).toHaveBeenCalledWith('breakfast');
  });

  // AC2 — publish and unpublish a menu
  it('unpublishes the menu from its switch', async () => {
    const fake = renderMenu();

    await userEvent
      .setup()
      .click(await screen.findByRole('switch', { name: /Menu published/ }));

    expect(fake.staff.menus.unpublish).toHaveBeenCalledWith('main');
  });

  it('says it could not save, and keeps the person here', async () => {
    renderMenu(failed(500));
    const omelette = await cardOf('Omelette');

    await userEvent
      .setup()
      .click(within(omelette).getByRole('button', { name: 'Hide the dish' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Could not save. Try again.',
    );
    expect(goToAddress).not.toHaveBeenCalled();
  });

  // AC7 — the sign-in ended during an edit
  it('sends the person to sign in when an edit gets 401', async () => {
    renderMenu(failed(401));
    const omelette = await cardOf('Omelette');

    await userEvent
      .setup()
      .click(within(omelette).getByRole('button', { name: 'Hide the dish' }));

    expect(goToAddress).toHaveBeenCalledWith('http://sso.example');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  // AC2 — publish the restaurant
  it('publishes the restaurant from the home page', async () => {
    const fake = fakeApiClient();
    const home: StaffMenusData = {
      restaurant: { name: 'Demo Restaurant', language: 'hy', published: false },
      menus: [
        {
          id: 'main',
          slug: 'main',
          name: 'Main menu',
          description: null,
          published: true,
          sortOrder: 1,
        },
      ],
      componentVariants: staffMenu().componentVariants,
    };
    fake.staff.menus.list.mockResolvedValue(succeeded(home));
    fake.pages.getLinks.mockResolvedValue(links);
    fake.staff.restaurant.publish.mockResolvedValue(succeeded(undefined));
    renderWithTexts(
      <WithApiClient apiClient={fake.apiClient}>
        <EditMode
          page={{ kind: 'home' }}
          allowed={ownersActions}
          onDone={vi.fn()}
        />
      </WithApiClient>,
      'en',
    );

    expect(await screen.findByText('Not published')).toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole('switch', { name: /Restaurant published/ }));

    expect(fake.staff.restaurant.publish).toHaveBeenCalledTimes(1);
    expect(fake.staff.menus.list).toHaveBeenCalledTimes(2);
  });
});
