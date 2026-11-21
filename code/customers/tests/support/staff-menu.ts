import type { StaffMenuData } from '@menu-labs/shared/api';

const photoOf = (name: string) => ({
  thumbnail: `https://images.example/${name}/w=160`,
  card: `https://images.example/${name}/w=600`,
  full: `https://images.example/${name}/w=1600`,
});

/** Demo's Main menu as staff read it, cut down: one category outside its window, one hidden dish. */
export function staffMenu(): StaffMenuData {
  return {
    restaurant: {
      name: 'Demo Restaurant',
      language: 'hy',
      currency: 'AMD',
      published: true,
    },
    menu: {
      id: 'main',
      slug: 'main',
      name: 'Main menu',
      description: null,
      published: true,
    },
    categories: [
      {
        id: 'breakfast',
        name: 'Breakfast',
        description: null,
        image: photoOf('breakfast'),
        shown: true,
        timeWindow: { startsAt: '08:00', endsAt: '12:00' },
        place: { sortOrder: 1, shown: true, timeWindow: null },
        hiddenFromGuestsBecause: ['outsideTimeWindow'],
        dishes: [
          {
            id: 'omelette',
            name: 'Omelette',
            description: 'Three eggs, butter, fresh herbs',
            image: photoOf('omelette'),
            price: 1800,
            shown: true,
            sortOrder: 1,
            hiddenFromGuestsBecause: [],
          },
        ],
      },
      {
        id: 'drinks',
        name: 'Drinks',
        description: null,
        image: null,
        shown: true,
        timeWindow: null,
        place: { sortOrder: 2, shown: true, timeWindow: null },
        hiddenFromGuestsBecause: [],
        dishes: [
          {
            id: 'water',
            name: 'Mineral water',
            description: null,
            image: photoOf('water'),
            price: 700,
            shown: false,
            sortOrder: 1,
            hiddenFromGuestsBecause: ['hidden'],
          },
          {
            id: 'tan',
            name: 'Tan',
            description: null,
            image: null,
            price: 600,
            shown: true,
            sortOrder: 2,
            hiddenFromGuestsBecause: [],
          },
        ],
      },
    ],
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
