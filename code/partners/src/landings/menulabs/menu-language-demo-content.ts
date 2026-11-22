import type { StaticImageData } from 'next/image';
import dolma from './photos/dolma.webp';
import gata from './photos/gata.webp';
import khachapuri from './photos/khachapuri.webp';
import porkBarbecue from './photos/pork-barbecue.webp';

/*
 * What the first screen's demo shows (SPEC-0002, FR34; the mock-up). It is the demo's
 * content, not the page's texts: a guest's menu in Armenian and then in French, and the
 * kitchen's ticket in Russian, the same whatever language the page is read in.
 */

/** A text of the guest's menu, in the two languages the demo shows it in. */
export type MenuText = { hy: string; fr: string };

export const restaurantName = 'Bistro Verde';

export const tableName: MenuText = { hy: 'Սեղան 7', fr: 'Table 7' };

export const languageName: MenuText = { hy: 'Հայերեն', fr: 'Français' };

export const categories: MenuText[] = [
  { hy: 'Տաք ուտեստներ', fr: 'Plats chauds' },
  { hy: 'Աղանդեր', fr: 'Desserts' },
];

export const dishes: {
  photo: StaticImageData;
  name: MenuText;
  description: MenuText;
  price: string;
}[] = [
  {
    photo: porkBarbecue,
    name: { hy: 'Խորոված', fr: 'Khorovats' },
    description: {
      hy: 'Խոզի միս, սոխ, լավաշ',
      fr: 'Porc grillé, oignons, lavash',
    },
    price: '3 200 ֏',
  },
  {
    photo: dolma,
    name: { hy: 'Տոլմա', fr: 'Tolma' },
    description: {
      hy: 'Խաղողի տերև, մածուն',
      fr: 'Feuilles de vigne, matsoun',
    },
    price: '2 400 ֏',
  },
  {
    photo: khachapuri,
    name: { hy: 'Խաչապուրի', fr: 'Khatchapouri' },
    description: { hy: 'Աճարական, ձու, կարագ', fr: 'À l’adjare, œuf, beurre' },
    price: '1 800 ֏',
  },
  {
    photo: gata,
    name: { hy: 'Գաթա', fr: 'Gata' },
    description: { hy: 'Տնական, խորիզով', fr: 'Brioche maison au khoriz' },
    price: '900 ֏',
  },
];

/** The cart: khorovats and gata, as the ticket says. */
export const cartSummary: MenuText = {
  hy: '2 ուտեստ · 4 100 ֏',
  fr: '2 plats · 4 100 ֏',
};

export const orderButton: MenuText = { hy: 'Պատվիրել', fr: 'Commander' };

/** The language sheet's heading: the guest may not read Armenian, so English too. */
export const languageSheetHeading = 'Ընտրեք լեզուն · Choose a language';

/** The languages on the sheet, each with the words it is found by. */
export const sheetLanguages: { name: string; searchedBy: string }[] = [
  { name: 'Հայերեն', searchedBy: 'հայերեն armenian' },
  { name: 'Русский', searchedBy: 'русский russian' },
  { name: 'English', searchedBy: 'english' },
  { name: 'Français', searchedBy: 'français french francais' },
  { name: 'Deutsch', searchedBy: 'deutsch german' },
  { name: 'Español', searchedBy: 'español spanish' },
  { name: '中文', searchedBy: '中文 chinese' },
  { name: 'العربية', searchedBy: 'العربية arabic' },
];

/** What the guest types to find French, letter by letter. */
export const typedSearches = ['f', 'fr', 'fra'] as const;

/** The kitchen's ticket, in the kitchen's language. */
export const ticket = {
  order: (number: number) => `Заказ №${number}`,
  table: 'Стол 7',
  station: 'КУХНЯ',
  lines: ['1× Хоровац', '1× Гата'],
};

/** The first order's number; each round's order is the next one. */
export const firstOrderNumber = 215;
