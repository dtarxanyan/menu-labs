import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { StaffMenusData } from '@menu-labs/shared/api';
import {
  pageAt,
  UnpublishedPageForStaff,
} from '@/editing/unpublished-page-for-staff';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

const navigation = vi.hoisted(() => ({ pathname: '/', refresh: vi.fn() }));
vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ refresh: navigation.refresh }),
}));
vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));
// The chunk itself, not next/dynamic's loading of it, which is outside these tests.
vi.mock('@/editing/edit-mode-loader', async () => ({
  EditModeLoader: (await import('@/editing/edit-mode')).EditMode,
}));

const ownersActions = {
  actions: ['staffMenu.list', 'staffRestaurant.publish', 'staffDish.hide'],
};
const unpublishedHome: StaffMenusData = {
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

function renderNotFound(pathname: string, allowedActions: unknown) {
  navigation.pathname = pathname;
  const fake = fakeApiClient();
  fake.rbac.getAllowedActions.mockResolvedValue(allowedActions);
  fake.pages.getLinks.mockResolvedValue(succeeded({ partner: null }));
  fake.staff.menus.list.mockResolvedValue(succeeded(unpublishedHome));
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <UnpublishedPageForStaff>
        <h1>404</h1>
      </UnpublishedPageForStaff>
    </WithApiClient>,
    'en',
  );
  return fake;
}

describe('pageAt', () => {
  it.each([
    ['/', { kind: 'home' }],
    ['/menu/bar', { kind: 'menu', slug: 'bar' }],
    ['/menu/bar/', { kind: 'menu', slug: 'bar' }],
    ['/menu/%D0%B1%D0%B0%D1%80', { kind: 'menu', slug: 'бар' }],
    ['/menu/bar/dishes', null],
    ['/about', null],
  ])('reads %s', (pathname, page) => {
    expect(pageAt(pathname)).toEqual(page);
  });
});

describe('UnpublishedPageForStaff', () => {
  afterEach(() => navigation.refresh.mockReset());

  // A guest keeps the 404: nothing tells them the restaurant is there (SPEC-0002, FR16)
  it('keeps the 404 for a guest, reading nothing of the staff’s', async () => {
    const fake = renderNotFound('/', failed(401));

    await waitFor(() => expect(fake.rbac.getAllowedActions).toHaveBeenCalled());
    expect(screen.getByRole('heading', { name: '404' })).toBeInTheDocument();
    expect(fake.staff.menus.list).not.toHaveBeenCalled();
  });

  // AC3 — the Owner of an unpublished restaurant sees its home page, marked
  it('shows staff the unpublished home page, marked, with "Edit"', async () => {
    const fake = renderNotFound('/', succeeded(ownersActions));
    const user = userEvent.setup();

    expect(
      await screen.findByRole('heading', { name: 'Demo Restaurant' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Not published')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '404' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Edit' }));

    expect(
      screen.getByRole('switch', { name: /Restaurant published/ }),
    ).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(navigation.refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('switch')).toBeNull();
    // Turning edit mode on and off reads the page no more.
    expect(fake.staff.menus.list).toHaveBeenCalledTimes(1);
  });

  it('shows staff an unpublished menu from its address', async () => {
    const menu = staffMenu();
    menu.menu.published = false;
    const fake = renderNotFound('/menu/main', succeeded(ownersActions));
    fake.staff.menus.find.mockResolvedValue(succeeded(menu));

    expect(
      await screen.findByRole('heading', { name: 'Main menu' }),
    ).toBeInTheDocument();
    expect(fake.staff.menus.find).toHaveBeenCalledWith('main');
    expect(screen.getByText('Not published')).toBeInTheDocument();
  });

  it('keeps the 404 for staff on a menu that is not there', async () => {
    const fake = renderNotFound('/menu/gone', succeeded(ownersActions));
    fake.staff.menus.find.mockResolvedValue(failed(404));

    await waitFor(() =>
      expect(fake.staff.menus.find).toHaveBeenCalledWith('gone'),
    );
    expect(
      await screen.findByRole('heading', { name: '404' }),
    ).toBeInTheDocument();
  });
});
