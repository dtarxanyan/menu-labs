import type { GuestMenusData } from '@menu-labs/shared/api';
import { screen } from '@testing-library/react';
import { HomeView } from '@/home/home-view';
import { renderWithTexts } from '../../support/render-with-texts';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

function homeWith(menus: GuestMenusData['menus']): GuestMenusData {
  return {
    restaurant: { name: 'Demo Restaurant' },
    menus,
    componentVariants: {
      menuList: 'standard',
      header: 'standard',
      dishList: 'standard',
      dish: 'standard',
      image: 'standard',
    },
  };
}

describe('HomeView', () => {
  // AC3 — the published menus, in order, as links; no jump
  it("lists the restaurant's menus in order, each a link to its page", () => {
    renderWithTexts(
      <HomeView
        home={homeWith([
          { slug: 'main', name: 'Main menu' },
          { slug: 'bar', name: 'Bar' },
        ])}
      />,
      'en',
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Demo Restaurant' }),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Main menu', '/menu/main'],
      ['Bar', '/menu/bar'],
    ]);
  });

  // AC4 — no published menu: "Menu coming soon"
  it.each([
    ['en', 'Menu coming soon'],
    ['hy', 'Մենյուն շուտով կհայտնվի'],
  ] as const)('says the menu is coming soon in %s', (language, text) => {
    renderWithTexts(<HomeView home={homeWith([])} />, language);

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  // AC6 — the page carries the language switcher
  it('offers the language switcher', () => {
    renderWithTexts(<HomeView home={homeWith([])} />, 'ru');

    expect(screen.getByRole('combobox', { name: 'Язык' })).toBeInTheDocument();
  });
});
