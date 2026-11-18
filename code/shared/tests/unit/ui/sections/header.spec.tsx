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
});
