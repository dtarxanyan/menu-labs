import type { TimeWindow } from '../src/common/time-of-day';
import type { Language } from '../src/generated/prisma/client.js';

// Demo's menus (SPEC-0002, FR35; ML-0016 planning): one of every case the pages must
// show — a window, one across midnight, a place's own window, a category hidden in one
// menu, a hidden dish, an empty category, a category in no menu, a dish in no category, a
// deleted dish, a dish named only in Armenian, a category in two menus and a dish in two
// categories, and photos — every category's and most dishes', 1600 × 1200, their sources in
// `demo-photos/SOURCES.md`. Prices in AMD.

/** Texts by language; the restaurant's, Armenian, is always there. */
export type DemoNames = { hy: string } & Partial<Record<Language, string>>;

export type DemoCategory = {
  id: string;
  names: DemoNames;
  /** Its photo in `demo-photos/`, without `.jpg`. */
  photo?: string;
  shown?: boolean;
  timeWindow?: TimeWindow;
};

export type DemoPlace = {
  categoryId: string;
  shown?: boolean;
  timeWindow?: TimeWindow;
};

export type DemoMenu = {
  id: string;
  slug: string;
  names: DemoNames;
  /** In order: the first is sort order 1. */
  places: DemoPlace[];
};

export type DemoDish = {
  id: string;
  names: DemoNames;
  /** Its photo in `demo-photos/`, without `.jpg`; none for a few, to show a dish without. */
  photo?: string;
  price: number;
  /** Each puts the dish last in that category, in the order the dishes are listed. */
  categoryIds: string[];
  shown?: boolean;
  deleted?: boolean;
};

/**
 * A fixed id, so Demo's pages keep their addresses after the seed runs again. A valid
 * UUID v7, as the API's parameters require.
 */
export const demoId = (serial: number) =>
  `019a8000-0000-7000-8000-${String(serial).padStart(12, '0')}`;

const breakfast = demoId(101);
const salads = demoId(102);
const hotDishes = demoId(103);
const desserts = demoId(104);
const drinks = demoId(105);
const cocktails = demoId(106);
const snacks = demoId(107);
const seasonal = demoId(108);
const kidsMenu = demoId(109);

export const demoCategories: DemoCategory[] = [
  {
    id: breakfast,
    photo: 'breakfast',
    names: { hy: 'Նախաճաշ', en: 'Breakfast', ru: 'Завтрак' },
    timeWindow: { startsAt: '08:00', endsAt: '12:00' },
  },
  {
    id: salads,
    photo: 'salads',
    names: { hy: 'Աղցաններ', en: 'Salads', ru: 'Салаты' },
  },
  {
    id: hotDishes,
    photo: 'hot-dishes',
    names: { hy: 'Տաք ուտեստներ', en: 'Hot dishes', ru: 'Горячие блюда' },
  },
  {
    id: desserts,
    photo: 'desserts',
    names: { hy: 'Աղանդեր', en: 'Desserts', ru: 'Десерты' },
  },
  {
    id: drinks,
    photo: 'drinks',
    names: { hy: 'Ըմպելիքներ', en: 'Drinks', ru: 'Напитки' },
  },
  {
    id: cocktails,
    photo: 'cocktails',
    names: { hy: 'Կոկտեյլներ', en: 'Cocktails', ru: 'Коктейли' },
    timeWindow: { startsAt: '18:00', endsAt: '02:00' },
  },
  {
    id: snacks,
    photo: 'snacks',
    names: { hy: 'Խորտիկներ', en: 'Snacks', ru: 'Закуски' },
  },
  {
    id: seasonal,
    photo: 'seasonal',
    names: { hy: 'Սեզոնային', en: 'Seasonal', ru: 'Сезонное' },
  },
  {
    id: kidsMenu,
    photo: 'kids-menu',
    names: { hy: 'Մանկական մենյու', en: 'Kids menu', ru: 'Детское меню' },
  },
];

export const demoMenus: DemoMenu[] = [
  {
    id: demoId(1),
    slug: 'main',
    names: { hy: 'Հիմնական մենյու', en: 'Main menu', ru: 'Основное меню' },
    places: [
      { categoryId: breakfast },
      { categoryId: salads },
      { categoryId: hotDishes },
      { categoryId: desserts },
      { categoryId: drinks },
      // Holds only a hidden dish: empty, so a guest does not see it.
      { categoryId: seasonal },
    ],
  },
  {
    id: demoId(2),
    slug: 'bar',
    names: { hy: 'Բար', en: 'Bar', ru: 'Бар' },
    places: [
      { categoryId: drinks },
      { categoryId: cocktails },
      { categoryId: snacks },
      { categoryId: breakfast, shown: false },
    ],
  },
  {
    id: demoId(3),
    slug: 'hotel',
    names: { hy: 'Հյուրանոց', en: 'Hotel', ru: 'Отель' },
    places: [
      {
        categoryId: breakfast,
        timeWindow: { startsAt: '07:00', endsAt: '11:00' },
      },
    ],
  },
];

export const demoDishes: DemoDish[] = [
  {
    id: demoId(201),
    photo: 'omelette',
    names: { hy: 'Ձվածեղ', en: 'Omelette', ru: 'Омлет' },
    price: 1800,
    categoryIds: [breakfast],
  },
  {
    id: demoId(202),
    photo: 'pancakes',
    names: { hy: 'Բլիթներ', en: 'Pancakes', ru: 'Блины' },
    price: 1600,
    categoryIds: [breakfast],
  },
  {
    id: demoId(203),
    photo: 'cheese-plate',
    names: { hy: 'Պանրի տեսականի', en: 'Cheese plate', ru: 'Сырная тарелка' },
    price: 3200,
    categoryIds: [breakfast],
  },
  {
    // Named only in Armenian: shown in Armenian on every page.
    id: demoId(204),
    photo: 'eggs-with-tomatoes',
    names: { hy: 'Ձու լոլիկով' },
    price: 1500,
    categoryIds: [breakfast],
  },
  {
    id: demoId(205),
    photo: 'tabbouleh',
    names: { hy: 'Թաբուլե', en: 'Tabbouleh', ru: 'Табуле' },
    price: 2200,
    categoryIds: [salads],
  },
  {
    id: demoId(206),
    photo: 'greek-salad',
    names: { hy: 'Հունական աղցան', en: 'Greek salad', ru: 'Греческий салат' },
    price: 2400,
    categoryIds: [salads],
  },
  {
    id: demoId(207),
    photo: 'caesar-salad',
    names: { hy: 'Կեսար', en: 'Caesar salad', ru: 'Салат «Цезарь»' },
    price: 2800,
    categoryIds: [salads],
  },
  {
    id: demoId(208),
    names: {
      hy: 'Սմբուկով աղցան',
      en: 'Eggplant salad',
      ru: 'Салат из баклажанов',
    },
    price: 2000,
    categoryIds: [salads],
  },
  {
    id: demoId(209),
    photo: 'pork-barbecue',
    names: { hy: 'Խոզի խորոված', en: 'Pork barbecue', ru: 'Шашлык из свинины' },
    price: 3500,
    categoryIds: [hotDishes],
  },
  {
    // In two categories.
    id: demoId(210),
    photo: 'khachapuri',
    names: { hy: 'Խաչապուրի', en: 'Khachapuri', ru: 'Хачапури' },
    price: 2600,
    categoryIds: [hotDishes, snacks],
  },
  {
    id: demoId(211),
    photo: 'dolma',
    names: { hy: 'Տոլմա', en: 'Dolma', ru: 'Долма' },
    price: 3000,
    categoryIds: [hotDishes],
  },
  {
    id: demoId(212),
    names: { hy: 'Հարիսա', en: 'Harissa', ru: 'Ариса' },
    price: 2800,
    categoryIds: [hotDishes],
  },
  {
    // Deleted: in the deleted list only, its place kept last in Hot dishes.
    id: demoId(213),
    names: { hy: 'Հին բուրգեր', en: 'Old burger', ru: 'Старый бургер' },
    price: 2500,
    categoryIds: [hotDishes],
    deleted: true,
  },
  {
    id: demoId(214),
    names: { hy: 'Գաթա', en: 'Gata', ru: 'Гата' },
    price: 1200,
    categoryIds: [desserts],
  },
  {
    id: demoId(215),
    photo: 'baklava',
    names: { hy: 'Փախլավա', en: 'Baklava', ru: 'Пахлава' },
    price: 1500,
    categoryIds: [desserts],
  },
  {
    id: demoId(216),
    photo: 'ice-cream',
    names: { hy: 'Պաղպաղակ', en: 'Ice cream', ru: 'Мороженое' },
    price: 1000,
    categoryIds: [desserts],
  },
  {
    id: demoId(217),
    photo: 'tan',
    names: { hy: 'Թան', en: 'Tan', ru: 'Тан' },
    price: 600,
    categoryIds: [drinks],
  },
  {
    id: demoId(218),
    photo: 'armenian-coffee',
    names: {
      hy: 'Հայկական սուրճ',
      en: 'Armenian coffee',
      ru: 'Армянский кофе',
    },
    price: 800,
    categoryIds: [drinks],
  },
  {
    id: demoId(219),
    photo: 'mineral-water',
    names: { hy: 'Հանքային ջուր', en: 'Mineral water', ru: 'Минеральная вода' },
    price: 700,
    categoryIds: [drinks],
  },
  {
    id: demoId(220),
    photo: 'apricot-juice',
    names: { hy: 'Ծիրանի հյութ', en: 'Apricot juice', ru: 'Абрикосовый сок' },
    price: 900,
    categoryIds: [drinks],
  },
  {
    id: demoId(221),
    photo: 'mojito',
    names: { hy: 'Մոխիտո', en: 'Mojito', ru: 'Мохито' },
    price: 3000,
    categoryIds: [cocktails],
  },
  {
    id: demoId(222),
    photo: 'apricot-sour',
    names: { hy: 'Ծիրանի սաուեր', en: 'Apricot sour', ru: 'Абрикосовый сауэр' },
    price: 3200,
    categoryIds: [cocktails],
  },
  {
    id: demoId(223),
    photo: 'pomegranate-spritz',
    names: {
      hy: 'Նռան սփրից',
      en: 'Pomegranate spritz',
      ru: 'Гранатовый спритц',
    },
    price: 3200,
    categoryIds: [cocktails],
  },
  {
    id: demoId(224),
    photo: 'french-fries',
    names: { hy: 'Կարտոֆիլ ֆրի', en: 'French fries', ru: 'Картофель фри' },
    price: 1200,
    categoryIds: [snacks],
  },
  {
    id: demoId(225),
    photo: 'mixed-nuts',
    names: {
      hy: 'Ընկույզի տեսականի',
      en: 'Mixed nuts',
      ru: 'Ассорти орехов',
    },
    price: 1500,
    categoryIds: [snacks],
  },
  {
    id: demoId(226),
    names: { hy: 'Լավաշի չիպսեր', en: 'Lavash chips', ru: 'Чипсы из лаваша' },
    price: 1000,
    categoryIds: [snacks],
  },
  {
    // Hidden: the only dish of Seasonal, which is empty for a guest.
    id: demoId(227),
    photo: 'khash',
    names: { hy: 'Խաշ', en: 'Khash', ru: 'Хаш' },
    price: 4000,
    categoryIds: [seasonal],
    shown: false,
  },
  {
    id: demoId(228),
    photo: 'chicken-nuggets',
    names: {
      hy: 'Հավի նագեթներ',
      en: 'Chicken nuggets',
      ru: 'Куриные наггетсы',
    },
    price: 1800,
    categoryIds: [kidsMenu],
  },
  {
    id: demoId(229),
    photo: 'kids-pasta',
    names: { hy: 'Մանկական մակարոն', en: 'Kids pasta', ru: 'Детская паста' },
    price: 1500,
    categoryIds: [kidsMenu],
  },
  {
    // In no category: under "No category" for staff.
    id: demoId(230),
    photo: 'chefs-special',
    names: {
      hy: 'Խոհարարի առաջարկ',
      en: "Chef's special",
      ru: 'Блюдо от шефа',
    },
    price: 5000,
    categoryIds: [],
  },
];
