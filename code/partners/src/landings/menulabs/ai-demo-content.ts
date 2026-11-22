import type { StaticImageData } from 'next/image';
import chefsSpecial from './photos/chefs-special.webp';
import dolma from './photos/dolma.webp';
import gata from './photos/gata.webp';
import khachapuri from './photos/khachapuri.webp';
import porkBarbecue from './photos/pork-barbecue.webp';

/*
 * What the AI section's demos show that is not the page's own text (SPEC-0002, FR34; the
 * mock-up): the restaurant's printed menu, in Armenian, and the guest's chat with the AI
 * waiter, in French — the same whatever language the page is read in. What the owner sees
 * and says is in the page's language, from the texts (developer, 2026-11-22: the visitor
 * reads their own language wherever they are the one using it).
 */

/** The dishes the owner's demos show, by the key of their texts in `landing.ai`. */
export const dishPhotos: Record<
  'khorovats' | 'tolma' | 'khachapuri' | 'gata' | 'lulaKebab',
  StaticImageData
> = {
  khorovats: porkBarbecue,
  tolma: dolma,
  khachapuri,
  gata,
  lulaKebab: chefsSpecial,
};

/** The dishes' prices, as the menu writes them. */
export const dishPrices = {
  khorovats: '3 200 ֏',
  tolma: '2 400 ֏',
  khachapuri: '1 800 ֏',
  gata: '900 ֏',
  lulaKebab: '2 800 ֏',
} as const;

/** The restaurant's printed menu, as the camera sees it: a card in Armenian. */
export const printedMenu = {
  brand: 'BISTRO',
  name: 'Verde',
  ornament: '· ❦ ·',
  sections: [
    {
      title: 'ՏԱՔ ՈՒՏԵՍՏՆԵՐ',
      items: [
        {
          photo: porkBarbecue,
          name: 'Խորոված',
          price: '3200',
          description: 'Խոզի միս, սոխ, լավաշ',
        },
        {
          photo: dolma,
          name: 'Տոլմա',
          price: '2400',
          description: 'Խաղողի տերև, մածուն',
        },
      ],
    },
    {
      title: 'ԽՄՈՐԵՂԵՆ ԵՎ ԱՂԱՆԴԵՐ',
      items: [
        {
          photo: khachapuri,
          name: 'Խաչապուրի',
          price: '1800',
          description: 'Աճարական, ձու, կարագ',
        },
        {
          photo: gata,
          name: 'Գաթա',
          price: '900',
          description: 'Տնական, խորիզով',
        },
      ],
    },
  ],
};

/** The guest's chat with the AI waiter, in French. */
export const waiterChat = {
  title: 'Serveur IA',
  language: '🌐 Français',
  messages: [
    { from: 'guest', text: 'Qu’est-ce qui va bien avec le khorovats ?' },
    {
      from: 'waiter',
      text: 'Un tan bien frais et des légumes grillés. Et pour finir, goûtez notre gata maison, la recette de la grand-mère du chef. 🍰',
    },
    { from: 'suggestions', text: '' },
    { from: 'guest', text: 'C’est épicé ?' },
    {
      from: 'waiter',
      text: 'Non, le khorovats n’est pas épicé. Si vous aimez le piquant, je peux vous proposer la sauce ajika.',
    },
  ] as const,
  suggestions: ['+ Tan · 600 ֏', '+ Gata · 900 ֏'],
  inputPlaceholder: 'Demandez ce que vous voulez…',
};
