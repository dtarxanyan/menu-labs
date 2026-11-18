import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MenusSheet } from '../../../src/ui/menus-sheet';

describe('MenusSheet', () => {
  it('opens the menus from the button: the current one marked, the home page last', async () => {
    render(
      <MenusSheet
        label="Меню"
        menus={[
          { name: 'Основное меню', address: '/menu/main', current: true },
          { name: 'Бар', address: '/menu/bar', current: false },
        ]}
        homeLink={{ label: 'Главная', address: '/' }}
      />,
    );

    await userEvent.setup().click(screen.getByRole('button', { name: 'Меню' }));

    const sheet = screen.getByRole('dialog', { name: 'Меню' });
    const links = within(sheet).getAllByRole('link');
    expect(
      links.map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Основное меню', '/menu/main'],
      ['Бар', '/menu/bar'],
      ['Главная', '/'],
    ]);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(links[1]).not.toHaveAttribute('aria-current');
  });
});
