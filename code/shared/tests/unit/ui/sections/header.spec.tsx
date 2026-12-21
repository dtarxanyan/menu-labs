import { render, screen } from '@testing-library/react';
import { Header } from '../../../../src/ui/sections/header/header';

describe('Header', () => {
  it("links the restaurant's name to its home page, and titles the page", () => {
    render(
      <Header
        variant="standard"
        restaurantName="Demo Restaurant"
        restaurantHomeAddress="/"
        title="Основное меню"
        languageSwitcher={<button type="button">Язык</button>}
      />,
    );

    expect(
      screen.getByRole('link', { name: 'Demo Restaurant' }),
    ).toHaveAttribute('href', '/');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Основное меню' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Язык' })).toBeInTheDocument();
  });

  it('shows the name as plain text with no address', () => {
    render(
      <Header
        variant="standard"
        restaurantName="Demo Restaurant"
        languageSwitcher={null}
      />,
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Demo Restaurant')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  // ML-0031 AC4 — the guest's table by the restaurant's name, not a part of the link home
  it.each(['/', undefined])(
    "shows the guest's table beside the name, outside its link (home address %s)",
    (restaurantHomeAddress) => {
      render(
        <Header
          variant="standard"
          restaurantName="Demo Restaurant"
          restaurantHomeAddress={restaurantHomeAddress}
          currentTable="Стол 8"
          title="Основное меню"
          languageSwitcher={null}
        />,
      );

      const table = screen.getByText('Стол 8');
      expect(table.closest('a')).toBeNull();
      expect(table.closest('h1')).toBeNull();
      expect(table.parentElement).toHaveTextContent('Demo RestaurantСтол 8');
    },
  );

  // ML-0031 — it comes after the page is drawn, so it must take no room of its own
  it("keeps the guest's table out of the flow", () => {
    render(
      <Header
        variant="standard"
        restaurantName="Demo Restaurant"
        currentTable="Стол 8"
        languageSwitcher={null}
      />,
    );

    expect(screen.getByText('Стол 8')).toHaveClass('absolute');
  });
});
