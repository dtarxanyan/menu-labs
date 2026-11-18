import { render, screen } from '@testing-library/react';
import { Dish } from '../../../../src/ui/sections/dish/dish';

const card = {
  address: 'https://images.example/omelette/w=600,h=375',
  width: 600,
  height: 375,
};

describe('Dish', () => {
  // AC1 — a dish with its photo
  it('shows a card: the photo, moving, then the name, price and description', () => {
    const { container } = render(
      <Dish
        variant="standard"
        view="photos"
        name="Омлет"
        description="Три яйца, сливочное масло, зелень"
        price="1 800 ֏"
        image={card}
        imageVariant="standard"
      />,
    );

    expect(
      screen.getByRole('heading', { level: 3, name: 'Омлет' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 800 ֏')).toBeInTheDocument();
    expect(
      screen.getByText('Три яйца, сливочное масло, зелень'),
    ).toBeInTheDocument();
    const photo = container.querySelector('img');
    expect(photo).toHaveAttribute('src', card.address);
    expect(photo).toHaveAttribute('loading', 'lazy');
    expect(
      container.querySelector('.motion-safe\\:animate-breathe'),
    ).not.toBeNull();
  });

  it('shows no photo for a dish without one, and no description when it has none', () => {
    const { container } = render(
      <Dish
        variant="standard"
        view="photos"
        name="Блюдо от шефа"
        description={null}
        price="5 000 ֏"
        image={null}
        imageVariant="standard"
      />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('p')).toBeNull();
  });

  it('draws a row in the list view, its small photo still', () => {
    const { container } = render(
      <Dish
        variant="standard"
        view="list"
        name="Омлет"
        description="Три яйца"
        price="1 800 ֏"
        image={{ ...card, width: 160, height: 100 }}
        imageVariant="standard"
      />,
    );

    expect(container.querySelector('img')).toHaveAttribute('width', '160');
    expect(
      container.querySelector('.motion-safe\\:animate-breathe'),
    ).toBeNull();
    expect(screen.getByText('Три яйца')).toBeInTheDocument();
  });
});
