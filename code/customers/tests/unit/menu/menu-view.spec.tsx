import type { GuestMenuData } from '@menu-labs/shared/api';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MenuPage } from '@/menu/load-menu-page';
import { MenuView } from '@/menu/menu-view';
import { menuViewCookieLifetimeSeconds } from '@/menu/menu-view-cookie';
import { renderWithTexts } from '../../support/render-with-texts';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const photoOf = (name: string) => ({
  thumbnail: `https://images.example/${name}/w=160,h=100`,
  card: `https://images.example/${name}/w=600,h=375`,
  full: `https://images.example/${name}/w=1600`,
});

function menuWith(categories: GuestMenuData['categories']): GuestMenuData {
  return {
    restaurant: { name: 'Demo Restaurant', currency: 'AMD' },
    menu: { slug: 'main', name: 'Main menu', description: null },
    categories,
    imageProportions: {
      dish: { width: 16, height: 10 },
      category: { width: 21, height: 9 },
    },
    componentVariants: {
      menuList: 'standard',
      header: 'standard',
      dishList: 'standard',
      dish: 'standard',
      image: 'standard',
    },
  };
}

const twoCategories = menuWith([
  {
    id: 'breakfast',
    name: 'Breakfast',
    description: null,
    image: photoOf('breakfast'),
    dishes: [
      {
        id: 'omelette',
        name: 'Omelette',
        description: 'Three eggs, butter, fresh herbs',
        image: photoOf('omelette'),
        price: 1800,
      },
      {
        id: 'eggs',
        // AC5 — named only in Armenian: the API answers its Armenian name
        name: 'Ձու լոլիկով',
        description: 'Ձու, լոլիկ, սոխ, կանաչի',
        image: photoOf('eggs'),
        price: 1500,
      },
    ],
  },
  {
    id: 'salads',
    name: 'Salads',
    description: null,
    image: null,
    dishes: [
      {
        id: 'tabbouleh',
        name: 'Tabbouleh',
        description: null,
        image: null,
        price: 2200,
      },
    ],
  },
]);

const oneMenu = [{ slug: 'main', name: 'Main menu' }];
const twoMenus = [...oneMenu, { slug: 'bar', name: 'Bar' }];

function renderMenu(page: MenuPage, initialView: 'photos' | 'list' = 'photos') {
  return renderWithTexts(
    <MenuView page={page} initialView={initialView} />,
    'en',
  );
}

describe('MenuView', () => {
  let writtenCookies: string[];

  beforeEach(() => {
    writtenCookies = [];
    vi.spyOn(document, 'cookie', 'set').mockImplementation((cookie) => {
      writtenCookies.push(cookie);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // AC1 — the categories and dishes in order, with their photos
  it('draws the categories and their dishes in order, with photos, prices and descriptions', () => {
    const { container } = renderMenu({ menu: twoCategories, menus: oneMenu });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Main menu' }),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['Breakfast', 'Salads']);
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Omelette', 'Ձու լոլիկով', 'Tabbouleh']);
    expect(screen.getByText('2 dishes')).toBeInTheDocument();
    expect(screen.getByText('1 dish')).toBeInTheDocument();
    // Matched as written: the spaces in a price are ones that never break.
    expect(
      screen.getAllByText(
        (_content, element) =>
          element?.tagName === 'SPAN' &&
          element.textContent === '1\u202f800\u00a0֏',
      ),
    ).toHaveLength(1);
    expect(
      screen.getByText('Three eggs, butter, fresh herbs'),
    ).toBeInTheDocument();
    const photos = [...container.querySelectorAll('img')].map((image) => [
      image.getAttribute('src'),
      image.getAttribute('height'),
    ]);
    expect(photos).toEqual([
      ['https://images.example/breakfast/w=600,h=375', '257'],
      ['https://images.example/omelette/w=600,h=375', '375'],
      ['https://images.example/eggs/w=600,h=375', '375'],
    ]);
  });

  // AC4 — a published menu with nothing to show
  it('says the menu is empty with no category', () => {
    renderMenu({ menu: menuWith([]), menus: oneMenu });

    expect(
      screen.getByText('Nothing in this menu right now'),
    ).toBeInTheDocument();
  });

  it('turns the photos into a list at once, and remembers it for the next visit', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { container } = renderMenu({ menu: twoCategories, menus: oneMenu });

    await userEvent.setup().click(screen.getByRole('button', { name: 'List' }));

    expect(
      container.querySelector('img[src*="omelette/w=160"]'),
    ).not.toBeNull();
    expect(container.querySelector('img[src*="omelette/w=600"]')).toBeNull();
    expect(writtenCookies).toEqual([
      `menuView=list; Path=/; Max-Age=${menuViewCookieLifetimeSeconds}; SameSite=Lax`,
    ]);
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('opens in the view the guest chose before', () => {
    const { container } = renderMenu(
      { menu: twoCategories, menus: oneMenu },
      'list',
    );

    expect(screen.getByRole('button', { name: 'List' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      container.querySelector('img[src*="omelette/w=160"]'),
    ).not.toBeNull();
  });

  it('offers the other menus from the bottom bar, the current one marked', async () => {
    renderMenu({ menu: twoCategories, menus: twoMenus });

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Menus' }));

    const sheet = screen.getByRole('dialog', { name: 'Menus' });
    expect(
      within(sheet)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Main menu', '/menu/main'],
      ['Bar', '/menu/bar'],
      ['Home page', '/'],
    ]);
    expect(
      within(sheet).getByRole('link', { name: 'Main menu' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('shows no menus button when the restaurant has one menu', () => {
    renderMenu({ menu: twoCategories, menus: oneMenu });

    expect(
      screen.queryByRole('button', { name: 'Menus' }),
    ).not.toBeInTheDocument();
  });

  it("links the restaurant's name to its home page", () => {
    renderMenu({ menu: twoCategories, menus: oneMenu });

    expect(
      screen.getByRole('link', { name: 'Demo Restaurant' }),
    ).toHaveAttribute('href', '/');
  });
});
