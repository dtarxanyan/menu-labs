import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  DishList,
  type DishListCategory,
} from '../../../../src/ui/sections/dish-list/dish-list';

const labels = {
  categories: 'Категории',
  previous: 'Предыдущие категории',
  next: 'Следующие категории',
};

const breakfast: DishListCategory = {
  id: 'breakfast',
  name: 'Завтрак',
  description: null,
  dishCountText: '2 блюда',
  cover: {
    address: 'https://images.example/breakfast',
    width: 600,
    height: 257,
  },
  dishes: (
    <>
      <p>Омлет</p>
      <p>Блины</p>
    </>
  ),
};
const salads: DishListCategory = {
  id: 'salads',
  name: 'Салаты',
  description: 'Свежие, каждый день',
  dishCountText: '1 блюдо',
  cover: null,
  dishes: <p>Табуле</p>,
};

function renderList(categories: DishListCategory[]) {
  return render(
    <DishList
      variant="standard"
      view="photos"
      categories={categories}
      emptyText="Сейчас в этом меню ничего нет"
      imageVariant="standard"
      categoryBarLabels={labels}
    />,
  );
}

describe('DishList', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // AC1 — the categories in order, each with its dishes, the cover where there is a photo
  it('draws each category in the order given: its cover, name, number and dishes', () => {
    const { container } = renderList([breakfast, salads]);

    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(['Завтрак', 'Салаты']);
    const [first, second] = container.querySelectorAll('section');
    expect(within(first).getByText('2 блюда')).toBeInTheDocument();
    expect(
      within(first)
        .getAllByText(/Омлет|Блины/)
        .map((dish) => dish.textContent),
    ).toEqual(['Омлет', 'Блины']);
    expect(first.querySelector('img')).toHaveAttribute(
      'src',
      'https://images.example/breakfast',
    );
    // Still: the motion belongs to the dishes.
    expect(first.querySelector('.motion-safe\\:animate-breathe')).toBeNull();
    expect(second.querySelector('img')).toBeNull();
    expect(within(second).getByText('Свежие, каждый день')).toBeInTheDocument();
  });

  // AC4 — a published menu with nothing to show
  it('says the menu is empty with no category', () => {
    renderList([]);

    expect(
      screen.getByText('Сейчас в этом меню ничего нет'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('puts a chip per category in the bar, the first one current', () => {
    renderList([breakfast, salads]);

    const chips = within(
      screen.getByRole('navigation', { name: 'Категории' }),
    ).getAllByRole('link');
    expect(chips.map((chip) => chip.textContent)).toEqual([
      'Завтрак',
      'Салаты',
    ]);
    expect(chips[0]).toHaveAttribute('aria-current', 'true');
    expect(chips[1]).not.toHaveAttribute('aria-current');
  });

  // ML-0018 review: a page opened or reloaded part way down
  it('marks the category already under the bar as soon as the bar appears', () => {
    vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) => {
      draw(0);
      return 0;
    });
    // The bar ends at 50 px; Breakfast's cover has gone above it, Salads' heading just
    // reached it.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        const top = this.closest('[data-category="breakfast"]')
          ? -300
          : this.closest('[data-category="salads"]')
            ? 40
            : 0;
        return {
          top,
          bottom: this.matches('.sticky') ? 50 : top + 100,
        } as DOMRect;
      },
    );

    renderList([breakfast, salads]);

    expect(screen.getByRole('link', { name: 'Салаты' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    vi.unstubAllGlobals();
  });

  it("scrolls a chip's category up to the bar, staying on the page", async () => {
    const scrollTo = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);
    renderList([breakfast, salads]);

    await userEvent.setup().click(screen.getByRole('link', { name: 'Салаты' }));

    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: expect.any(Number) }),
    );
    expect(window.location.hash).toBe('');
  });

  it('shows no arrows while every chip fits', () => {
    renderList([breakfast, salads]);

    expect(
      screen.queryByRole('button', { name: 'Следующие категории' }),
    ).not.toBeInTheDocument();
  });

  it('offers the arrows when the chips overflow, the one with nothing behind it off', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
    renderList([breakfast, salads]);

    expect(
      screen.getByRole('button', { name: 'Следующие категории' }),
    ).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Предыдущие категории' }),
    ).toBeDisabled();
  });
});
