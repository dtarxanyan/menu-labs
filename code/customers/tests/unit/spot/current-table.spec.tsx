import type { GuestMenusData, StaffMenusData } from '@menu-labs/shared/api';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { EditButton } from '@/editing/edit-button';
import { EditModeHost } from '@/editing/edit-mode-host';
import { StaffHomeView } from '@/editing/staff-home-view';
import { StaffMenuView } from '@/editing/staff-menu-view';
import { HomeView } from '@/home/home-view';
import type { Language } from '@/language/languages';
import type { MenuPage } from '@/menu/load-menu-page';
import { MenuView } from '@/menu/menu-view';
import { CurrentSpotProvider } from '@/spot/current-spot-context';
import { CurrentTable } from '@/spot/current-table';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { WithApiClient } from '../../support/fake-browser-api';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

// Stands in for the chunk: its own header, as edit mode's views draw theirs.
vi.mock('@/editing/edit-mode-loader', () => ({
  EditModeLoader: ({ onDone }: { onDone: () => void }) => (
    <div>
      <h1>Editing</h1>
      <CurrentTable />
      <button type="button" onClick={onDone}>
        Done
      </button>
    </div>
  ),
}));

const componentVariants = {
  menuList: 'standard',
  header: 'standard',
  dishList: 'standard',
  dish: 'standard',
  image: 'standard',
} as const;

const home: GuestMenusData = {
  restaurant: { name: 'Demo Restaurant' },
  menus: [{ slug: 'main', name: 'Main menu' }],
  componentVariants,
};
const staffHome: StaffMenusData = {
  restaurant: { name: 'Demo Restaurant', language: 'hy', published: true },
  menus: [],
  componentVariants,
};
const menuPage: MenuPage = {
  menu: {
    restaurant: { name: 'Demo Restaurant', currency: 'AMD' },
    menu: { slug: 'main', name: 'Main menu', description: null },
    categories: [],
    imageProportions: {
      dish: { width: 16, height: 10 },
      category: { width: 21, height: 9 },
    },
    componentVariants,
  },
  menus: home.menus,
};

function renderAtTable(
  page: ReactElement,
  answer: unknown,
  language: Language = 'en',
) {
  const fake = fakeApiClient();
  fake.public.spots.current.mockResolvedValue(answer);
  fake.rbac.getAllowedActions.mockResolvedValue(
    succeeded({ actions: ['staffDish.hide'] }),
  );
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <CurrentSpotProvider>{page}</CurrentSpotProvider>
    </WithApiClient>,
    language,
  );
  return fake;
}

const atTable8 = succeeded({ spot: { number: 8 } });

describe('The guest’s table in the header', () => {
  // AC4 — the guest's pages; and edit mode's, the same (planning ML-0031)
  it.each([
    ['the home page', <HomeView home={home} />],
    ['a menu', <MenuView page={menuPage} initialView="photos" />],
    [
      'the home page being edited',
      <StaffHomeView home={staffHome} edits={{}} />,
    ],
    ['a menu being edited', <StaffMenuView menu={staffMenu()} edits={{}} />],
  ])('is shown on %s', async (_page, view) => {
    renderAtTable(view, atTable8);

    expect(
      await within(screen.getByRole('banner')).findByText('Table 8'),
    ).toBeInTheDocument();
  });

  // AC4 — in the page's language
  it.each([
    ['hy', 'Սեղան 8'],
    ['en', 'Table 8'],
    ['ru', 'Стол 8'],
  ] as const)('is named in %s: %s', async (language, name) => {
    renderAtTable(<HomeView home={home} />, atTable8, language);

    expect(await screen.findByText(name)).toBeInTheDocument();
  });

  // AC4 — at another restaurant the API answers no table; and a fault says nothing
  it.each([
    ['no table here', succeeded({ spot: null })],
    ['an error', failed(500)],
    ['no answer', { outcome: 'networkFailure' }],
  ])('is not shown for %s, and nothing is said', async (_case, answer) => {
    const fake = renderAtTable(<HomeView home={home} />, answer);

    await waitFor(() =>
      expect(fake.public.spots.current).toHaveBeenCalledTimes(1),
    );
    // Lets the answer reach the page before looking for what it must not add.
    await act(async () => undefined);
    expect(screen.queryByText(/Table/)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('stays through "Edit" and "Done", asked only once', async () => {
    const fake = renderAtTable(
      <EditModeHost page={{ kind: 'home' }}>
        <CurrentTable />
        <EditButton />
      </EditModeHost>,
      atTable8,
    );
    const user = userEvent.setup();
    expect(await screen.findByText('Table 8')).toBeInTheDocument();

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(
      screen.getByRole('heading', { name: 'Editing' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Table 8')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Table 8')).toBeInTheDocument();
    expect(fake.public.spots.current).toHaveBeenCalledTimes(1);
  });
});
