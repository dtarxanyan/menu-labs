import type { TimeWindow } from '../src/common/time-of-day';
import type { Language } from '../src/generated/prisma/client.js';

// Demo's menus (SPEC-0002, FR35; ML-0016 planning): one of every case the pages must
// show — a window, one across midnight, a place's own window, a category hidden in one
// menu, a hidden dish, an empty category, a category in no menu, a dish in no category, a
// deleted dish, a dish named only in Armenian, a category in two menus and a dish in two
// categories; photos — every category's and every live dish's, 1600 × 1200, their sources
// in `demo-photos/SOURCES.md` — and a description for every dish (ML-0018). Prices in AMD.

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
  /** Short, ingredient-like — later the ingredients themselves; in the languages it is named in. */
  descriptions: DemoNames;
  /** Its photo in `demo-photos/`, without `.jpg` — every live dish has one (ML-0018). */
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
    descriptions: {
      hy: 'Երեք ձու, կարագ, կանաչի',
      en: 'Three eggs, butter, fresh herbs',
      ru: 'Три яйца, сливочное масло, зелень',
    },
    price: 1800,
    categoryIds: [breakfast],
  },
  {
    id: demoId(202),
    photo: 'pancakes',
    names: { hy: 'Բլիթներ', en: 'Pancakes', ru: 'Блины' },
    descriptions: {
      hy: 'Բարակ բլիթներ թթվասերով և մեղրով',
      en: 'Thin pancakes with sour cream and honey',
      ru: 'Тонкие блины со сметаной и мёдом',
    },
    price: 1600,
    categoryIds: [breakfast],
  },
  {
    id: demoId(203),
    photo: 'cheese-plate',
    names: { hy: 'Պանրի տեսականի', en: 'Cheese plate', ru: 'Сырная тарелка' },
    descriptions: {
      hy: 'Լոռի, չեչիլ, այծի պանիր, ընկույզ, մեղր',
      en: 'Lori, chechil and goat cheese, walnuts, honey',
      ru: 'Лори, чечил, козий сыр, грецкие орехи, мёд',
    },
    price: 3200,
    categoryIds: [breakfast],
  },
  {
    // Named only in Armenian: shown in Armenian on every page.
    id: demoId(204),
    photo: 'eggs-with-tomatoes',
    names: { hy: 'Ձու լոլիկով' },
    descriptions: { hy: 'Ձու, լոլիկ, սոխ, կանաչի' },
    price: 1500,
    categoryIds: [breakfast],
  },
  {
    id: demoId(205),
    photo: 'tabbouleh',
    names: { hy: 'Թաբուլե', en: 'Tabbouleh', ru: 'Табуле' },
    descriptions: {
      hy: 'Բլղուր, մաղադանոս, լոլիկ, անանուխ, կիտրոն',
      en: 'Bulgur, parsley, tomatoes, mint, lemon',
      ru: 'Булгур, петрушка, помидоры, мята, лимон',
    },
    price: 2200,
    categoryIds: [salads],
  },
  {
    id: demoId(206),
    photo: 'greek-salad',
    names: { hy: 'Հունական աղցան', en: 'Greek salad', ru: 'Греческий салат' },
    descriptions: {
      hy: 'Լոլիկ, վարունգ, ֆետա, ձիթապտուղ, կարմիր սոխ',
      en: 'Tomatoes, cucumbers, feta, olives, red onion',
      ru: 'Помидоры, огурцы, фета, оливки, красный лук',
    },
    price: 2400,
    categoryIds: [salads],
  },
  {
    id: demoId(207),
    photo: 'caesar-salad',
    names: { hy: 'Կեսար', en: 'Caesar salad', ru: 'Салат «Цезарь»' },
    descriptions: {
      hy: 'Հազար, հավ, պարմեզան, չորահաց, «Կեսար» սոուս',
      en: 'Romaine, chicken, parmesan, croutons, Caesar dressing',
      ru: 'Романо, курица, пармезан, сухарики, соус «Цезарь»',
    },
    price: 2800,
    categoryIds: [salads],
  },
  {
    id: demoId(208),
    photo: 'eggplant-salad',
    names: {
      hy: 'Սմբուկով աղցան',
      en: 'Eggplant salad',
      ru: 'Салат из баклажанов',
    },
    descriptions: {
      hy: 'Կրակի վրա խորոված սմբուկ, պղպեղ, սխտոր, նուռ',
      en: 'Fire-roasted eggplant, peppers, garlic, pomegranate',
      ru: 'Печённые на огне баклажаны, перец, чеснок, гранат',
    },
    price: 2000,
    categoryIds: [salads],
  },
  {
    id: demoId(209),
    photo: 'pork-barbecue',
    names: { hy: 'Խոզի խորոված', en: 'Pork barbecue', ru: 'Шашлык из свинины' },
    descriptions: {
      hy: 'Խոզի վիզ մանղալի վրա, սոխ, լավաշ',
      en: 'Pork neck from the grill, onions, lavash',
      ru: 'Свиная шея с мангала, лук, лаваш',
    },
    price: 3500,
    categoryIds: [hotDishes],
  },
  {
    // In two categories.
    id: demoId(210),
    photo: 'khachapuri',
    names: { hy: 'Խաչապուրի', en: 'Khachapuri', ru: 'Хачапури' },
    descriptions: {
      hy: 'Աջարական՝ պանիր, ձվի դեղնուց, կարագ',
      en: 'Adjarian style: cheese, egg yolk, butter',
      ru: 'По-аджарски: сыр, желток, сливочное масло',
    },
    price: 2600,
    categoryIds: [hotDishes, snacks],
  },
  {
    id: demoId(211),
    photo: 'dolma',
    names: { hy: 'Տոլմա', en: 'Dolma', ru: 'Долма' },
    descriptions: {
      hy: 'Խաղողի տերև, տավարի աղացած միս, բրինձ, սխտորով մածուն',
      en: 'Grape leaves, minced beef, rice, garlic yogurt',
      ru: 'Виноградные листья, говяжий фарш, рис, мацун с чесноком',
    },
    price: 3000,
    categoryIds: [hotDishes],
  },
  {
    // Manti, not harissa as before ML-0018: no free photo of harissa alone was found.
    id: demoId(212),
    photo: 'manti',
    names: { hy: 'Մանթի', en: 'Manti', ru: 'Манты' },
    descriptions: {
      hy: 'Թխված փոքրիկ մանթի, մածուն, լոլիկով կարագ',
      en: 'Small baked dumplings, yogurt, tomato butter',
      ru: 'Запечённые маленькие манты, мацун, томатное масло',
    },
    price: 2800,
    categoryIds: [hotDishes],
  },
  {
    // Deleted: in the deleted list only, its place kept last in Hot dishes.
    id: demoId(213),
    names: { hy: 'Հին բուրգեր', en: 'Old burger', ru: 'Старый бургер' },
    descriptions: {
      hy: 'Տավարի կոտլետ, չեդեր, թթու վարունգ',
      en: 'Beef patty, cheddar, pickles',
      ru: 'Говяжья котлета, чеддер, маринованные огурцы',
    },
    price: 2500,
    categoryIds: [hotDishes],
    deleted: true,
  },
  {
    id: demoId(214),
    photo: 'gata',
    names: { hy: 'Գաթա', en: 'Gata', ru: 'Гата' },
    descriptions: {
      hy: 'Քաղցր խմորեղեն խորիզով',
      en: 'Sweet pastry with a buttery khoriz filling',
      ru: 'Сладкая выпечка с начинкой хориз',
    },
    price: 1200,
    categoryIds: [desserts],
  },
  {
    id: demoId(215),
    photo: 'baklava',
    names: { hy: 'Փախլավա', en: 'Baklava', ru: 'Пахлава' },
    descriptions: {
      hy: 'Շերտավոր խմոր, ընկույզ, մեղրի օշարակ',
      en: 'Filo, walnuts, honey syrup',
      ru: 'Слоёное тесто, грецкие орехи, медовый сироп',
    },
    price: 1500,
    categoryIds: [desserts],
  },
  {
    id: demoId(216),
    photo: 'ice-cream',
    names: { hy: 'Պաղպաղակ', en: 'Ice cream', ru: 'Мороженое' },
    descriptions: {
      hy: 'Երեք գնդիկ՝ վանիլ, շոկոլադ, ծիրան',
      en: 'Three scoops: vanilla, chocolate, apricot',
      ru: 'Три шарика: ваниль, шоколад, абрикос',
    },
    price: 1000,
    categoryIds: [desserts],
  },
  {
    id: demoId(217),
    photo: 'tan',
    names: { hy: 'Թան', en: 'Tan', ru: 'Тан' },
    descriptions: {
      hy: 'Սառը, աղի մածնային ըմպելիք',
      en: 'Chilled salted yogurt drink',
      ru: 'Холодный солёный напиток из мацуна',
    },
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
    descriptions: {
      hy: 'Եփված ջեզվեում, ցանկության դեպքում՝ հելով',
      en: 'Brewed in a jazzve, with cardamom on request',
      ru: 'Сварен в джезве, по желанию с кардамоном',
    },
    price: 800,
    categoryIds: [drinks],
  },
  {
    id: demoId(219),
    photo: 'mineral-water',
    names: { hy: 'Հանքային ջուր', en: 'Mineral water', ru: 'Минеральная вода' },
    descriptions: {
      hy: 'Գազավորված, 0,5 լ',
      en: 'Sparkling, 0.5 l',
      ru: 'Газированная, 0,5 л',
    },
    price: 700,
    categoryIds: [drinks],
  },
  {
    id: demoId(220),
    photo: 'apricot-juice',
    names: { hy: 'Ծիրանի հյութ', en: 'Apricot juice', ru: 'Абрикосовый сок' },
    descriptions: {
      hy: 'Թարմ քամված, Արարատյան դաշտի ծիրանից',
      en: 'Freshly squeezed, Ararat valley apricots',
      ru: 'Свежевыжатый, из абрикосов Араратской долины',
    },
    price: 900,
    categoryIds: [drinks],
  },
  {
    id: demoId(221),
    photo: 'mojito',
    names: { hy: 'Մոխիտո', en: 'Mojito', ru: 'Мохито' },
    descriptions: {
      hy: 'Ռոմ, լայմ, անանուխ, սոդա',
      en: 'Rum, lime, mint, soda',
      ru: 'Ром, лайм, мята, содовая',
    },
    price: 3000,
    categoryIds: [cocktails],
  },
  {
    id: demoId(222),
    photo: 'apricot-sour',
    names: { hy: 'Ծիրանի սաուեր', en: 'Apricot sour', ru: 'Абрикосовый сауэр' },
    descriptions: {
      hy: 'Ծիրանի օղի, կիտրոն, ձվի սպիտակուց',
      en: 'Apricot brandy, lemon, egg white',
      ru: 'Абрикосовая водка, лимон, белок',
    },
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
    descriptions: {
      hy: 'Նռան գինի, պրոսեկո, սոդա, նարինջ',
      en: 'Pomegranate wine, prosecco, soda, orange',
      ru: 'Гранатовое вино, просекко, содовая, апельсин',
    },
    price: 3200,
    categoryIds: [cocktails],
  },
  {
    id: demoId(224),
    photo: 'french-fries',
    names: { hy: 'Կարտոֆիլ ֆրի', en: 'French fries', ru: 'Картофель фри' },
    descriptions: {
      hy: 'Խրթխրթան կարտոֆիլ, սխտորով սոուս',
      en: 'Crispy fries, garlic sauce',
      ru: 'Хрустящий картофель, чесночный соус',
    },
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
    descriptions: {
      hy: 'Ընկույզ, նուշ, պնդուկ, կեշյու',
      en: 'Walnuts, almonds, hazelnuts, cashews',
      ru: 'Грецкие орехи, миндаль, фундук, кешью',
    },
    price: 1500,
    categoryIds: [snacks],
  },
  {
    id: demoId(226),
    photo: 'lavash-chips',
    names: { hy: 'Լավաշի չիպսեր', en: 'Lavash chips', ru: 'Чипсы из лаваша' },
    descriptions: {
      hy: 'Թխված լավաշ, կանաչիով մածնային սոուս',
      en: 'Baked lavash, herb yogurt dip',
      ru: 'Запечённый лаваш, соус из мацуна с зеленью',
    },
    price: 1000,
    categoryIds: [snacks],
  },
  {
    // Hidden: the only dish of Seasonal, which is empty for a guest.
    id: demoId(227),
    photo: 'khash',
    names: { hy: 'Խաշ', en: 'Khash', ru: 'Хаш' },
    descriptions: {
      hy: 'Տավարի արգանակ, սխտոր, չոր լավաշ, բողկ',
      en: 'Beef broth, garlic, dried lavash, radish',
      ru: 'Говяжий бульон, чеснок, сухой лаваш, редис',
    },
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
    descriptions: {
      hy: 'Կետչուպով և կարտոֆիլ ֆրիով',
      en: 'With ketchup and fries',
      ru: 'С кетчупом и картофелем фри',
    },
    price: 1800,
    categoryIds: [kidsMenu],
  },
  {
    id: demoId(229),
    photo: 'kids-pasta',
    names: { hy: 'Մանկական մակարոն', en: 'Kids pasta', ru: 'Детская паста' },
    descriptions: {
      hy: 'Մակարոն լոլիկի սոուսով և պանրով',
      en: 'Pasta with tomato sauce and cheese',
      ru: 'Паста с томатным соусом и сыром',
    },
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
    descriptions: {
      hy: 'Օրվա ուտեստի մասին հարցրեք մատուցողին',
      en: "Ask your waiter about today's dish",
      ru: 'О блюде дня спросите официанта',
    },
    price: 5000,
    categoryIds: [],
  },
];
