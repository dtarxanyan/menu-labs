import { render, screen, within } from '@testing-library/react';
import { Dish } from '../../../../src/ui/sections/dish/dish';
import { DishList } from '../../../../src/ui/sections/dish-list/dish-list';
import { Header } from '../../../../src/ui/sections/header/header';
import { MenuList } from '../../../../src/ui/sections/menu-list/menu-list';

const card = {
  address: 'https://images.example/water',
  width: 600,
  height: 375,
};

describe('the sections in edit mode', () => {
  it('puts a dish’s tools, the veil on its photo and its marks where they belong', () => {
    const { container } = render(
      <Dish
        variant="standard"
        view="photos"
        name="Минеральная вода"
        description={null}
        price="700 ֏"
        image={card}
        imageVariant="standard"
        tools={<button type="button">Показать блюдо</button>}
        veil={<span>Скрыто от гостей</span>}
        badges={<span>Ещё причина</span>}
      />,
    );

    const photo = container
      .querySelector('img')
      ?.closest('div[style]') as HTMLElement;
    expect(within(photo).getByText('Скрыто от гостей')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Показать блюдо' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ещё причина')).toBeInTheDocument();
  });

  it('puts a placeholder where a dish with no photo has none', () => {
    render(
      <Dish
        variant="standard"
        view="photos"
        name="Блюдо от шефа"
        description={null}
        price="5 000 ֏"
        image={null}
        imageVariant="standard"
        photoPlaceholder={<div>Нет фото</div>}
      />,
    );

    expect(screen.getByText('Нет фото')).toBeInTheDocument();
  });

  it('puts a category’s tools, veil and marks, and what follows its dishes and the list', () => {
    render(
      <DishList
        variant="standard"
        view="photos"
        imageVariant="standard"
        emptyText="Пусто"
        categoryBarLabels={{
          categories: 'Категории',
          previous: 'Назад',
          next: 'Вперёд',
        }}
        categories={[
          {
            id: 'breakfast',
            name: 'Завтрак',
            description: null,
            dishCountText: '4 блюда',
            cover: card,
            dishes: <p>Омлет</p>,
            tools: <button type="button">Изменить категорию</button>,
            veil: <span>Вне времени · 08:00–12:00</span>,
            badges: <span>Пусто — гости не видят</span>,
            after: <button type="button">+ Блюдо</button>,
          },
        ]}
        after={<button type="button">+ Категория</button>}
      />,
    );

    for (const name of ['Изменить категорию', '+ Блюдо', '+ Категория']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.getByText('Вне времени · 08:00–12:00')).toBeInTheDocument();
    expect(screen.getByText('Пусто — гости не видят')).toBeInTheDocument();
  });

  it('offers "+ Category" even in a menu with nothing in it', () => {
    render(
      <DishList
        variant="standard"
        view="photos"
        imageVariant="standard"
        emptyText="Сейчас в этом меню ничего нет"
        categoryBarLabels={{
          categories: 'Категории',
          previous: 'Назад',
          next: 'Вперёд',
        }}
        categories={[]}
        after={<button type="button">+ Категория</button>}
      />,
    );

    expect(
      screen.getByRole('button', { name: '+ Категория' }),
    ).toBeInTheDocument();
  });

  it('marks a menu and offers "+ Menu"', () => {
    render(
      <MenuList
        variant="standard"
        menus={[
          {
            name: 'Отель',
            address: '/menu/hotel',
            badges: <span>Не опубликовано</span>,
          },
        ]}
        emptyText="Меню скоро появится"
        after={<button type="button">+ Меню</button>}
      />,
    );

    expect(screen.getByText('Не опубликовано')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Меню' })).toBeInTheDocument();
  });

  it('puts "Edit" beside the language switcher', () => {
    render(
      <Header
        variant="standard"
        restaurantName="Demo Restaurant"
        languageSwitcher={<button type="button">Язык</button>}
        actions={<button type="button">Редактировать</button>}
      />,
    );

    expect(
      screen.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['Редактировать', 'Язык']);
  });

  it('puts the title’s tool beside the title', () => {
    render(
      <Header
        variant="standard"
        restaurantName="Demo Restaurant"
        title="Основное меню"
        languageSwitcher={<button type="button">Язык</button>}
        titleTools={<button type="button">Изменить меню</button>}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Основное меню' }).parentElement,
    ).toContainElement(screen.getByRole('button', { name: 'Изменить меню' }));
  });

  // ML-0020, AC2 — in the list view a row is dragged by its grip, in front
  it('puts a list row’s grip in front, and its veil over the small photo', () => {
    const { container } = render(
      <Dish
        variant="standard"
        view="list"
        name="Минеральная вода"
        description={null}
        price="700 ֏"
        image={{ ...card, width: 160, height: 100 }}
        imageVariant="standard"
        handle={<button type="button">Перетащить</button>}
        veil={<span>серая вуаль</span>}
      />,
    );

    const row = container.querySelector('article') as HTMLElement;
    expect(row.firstElementChild).toBe(
      screen.getByRole('button', { name: 'Перетащить' }),
    );
    const photo = container
      .querySelector('img')
      ?.closest('div[style]') as HTMLElement;
    expect(within(photo).getByText('серая вуаль')).toBeInTheDocument();
  });

  // ML-0020, AC2 — in the photo view a card closes with its place in order
  it('closes a photo card with what it is given', () => {
    const { container } = render(
      <Dish
        variant="standard"
        view="photos"
        name="Омлет"
        description={null}
        price="1 800 ֏"
        image={card}
        imageVariant="standard"
        after={<div>Место 2 из 4</div>}
      />,
    );

    expect(container.querySelector('article')?.lastElementChild).toBe(
      screen.getByText('Место 2 из 4'),
    );
  });

  it('closes a menu’s card with what it is given, and lets the cards be laid out', () => {
    const arrange = vi.fn(
      (cards: { address: string; card: React.ReactNode }[]) => (
        <ol>
          {cards.map(({ address, card: menuCard }) => (
            <li key={address} data-address={address}>
              {menuCard}
            </li>
          ))}
        </ol>
      ),
    );
    render(
      <MenuList
        variant="standard"
        menus={[
          {
            name: 'Основное меню',
            address: '/menu/main',
            after: <p>Место 1 из 2</p>,
          },
          { name: 'Бар', address: '/menu/bar', after: <p>Место 2 из 2</p> },
        ]}
        emptyText="Меню скоро появится"
        arrange={arrange}
      />,
    );

    const [main, bar] = screen.getAllByRole('listitem');
    expect(main).toHaveAttribute('data-address', '/menu/main');
    expect(
      within(main).getByRole('link', { name: 'Основное меню' }),
    ).toHaveAttribute('href', '/menu/main');
    expect(within(main).getByText('Место 1 из 2')).toBeInTheDocument();
    expect(within(bar).getByText('Место 2 из 2')).toBeInTheDocument();
  });

  // AC1 — a guest's page has none of it
  it('draws none of it for a guest', () => {
    const { container } = render(
      <Dish
        variant="standard"
        view="photos"
        name="Омлет"
        description={null}
        price="1 800 ֏"
        image={card}
        imageVariant="standard"
      />,
    );

    expect(container.querySelector('button')).toBeNull();
  });
});
