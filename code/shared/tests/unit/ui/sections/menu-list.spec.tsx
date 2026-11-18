import { render, screen } from '@testing-library/react';
import { MenuList } from '../../../../src/ui/sections/menu-list/menu-list';

describe('MenuList', () => {
  // AC3 — the published menus, in order, each a link to its page
  it('lists the menus in the order given, each a link', () => {
    render(
      <MenuList
        variant="standard"
        menus={[
          { name: 'Основное меню', address: '/menu/main' },
          { name: 'Бар', address: '/menu/bar' },
        ]}
        emptyText="Меню скоро появится"
      />,
    );

    expect(
      screen
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Основное меню', '/menu/main'],
      ['Бар', '/menu/bar'],
    ]);
    expect(screen.queryByText('Меню скоро появится')).not.toBeInTheDocument();
  });

  // AC4 — no published menu
  it('says the menu is coming soon when there is none', () => {
    render(
      <MenuList
        variant="standard"
        menus={[]}
        emptyText="Меню скоро появится"
      />,
    );

    expect(screen.getByText('Меню скоро появится')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
