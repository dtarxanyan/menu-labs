/** How many table cards go on one A4 sheet (SPEC-0003, FR14). */
export const cardsPerSheetChoices = [1, 2, 4, 8] as const;

export type CardsPerSheet = (typeof cardsPerSheetChoices)[number];

/** The A4 sheet, in millimetres. */
export const sheetWidthMm = 210;
export const sheetHeightMm = 297;
/** At least this much from the sheet's edge and between two cards, to cut them apart. */
export const cardSpacingMm = 5;

/**
 * Columns and rows for each choice. With 2 and 8 a card is an A5 or A7 lying across the
 * sheet, so it is wider than tall (SPEC-0003, FR14).
 */
const grids: Record<
  CardsPerSheet,
  { columns: number; rows: number; acrossTheSheet: boolean }
> = {
  1: { columns: 1, rows: 1, acrossTheSheet: false },
  2: { columns: 1, rows: 2, acrossTheSheet: true },
  4: { columns: 2, rows: 2, acrossTheSheet: false },
  8: { columns: 2, rows: 4, acrossTheSheet: true },
};

export type CardPlace = { xMm: number; yMm: number };

export type SheetLayout = {
  cardWidthMm: number;
  cardHeightMm: number;
  /** One entry per sheet: where each of its cards' top-left corner is. */
  sheets: CardPlace[][];
};

/**
 * Where `cardCount` cards go, `cardsPerSheet` to an A4 sheet: each card as large as it can
 * be in an A sheet's proportion with the spacing kept, and the room left over shared
 * between the cards, as `justify` would — or around a single one (planning ML-0030).
 */
export function layOutSheets(
  cardCount: number,
  cardsPerSheet: CardsPerSheet,
): SheetLayout {
  const { columns, rows, acrossTheSheet } = grids[cardsPerSheet];
  const roomWidthMm = sheetWidthMm - 2 * cardSpacingMm;
  const roomHeightMm = sheetHeightMm - 2 * cardSpacingMm;
  const heightPerWidth = acrossTheSheet ? 1 / Math.SQRT2 : Math.SQRT2;

  let cardWidthMm = (roomWidthMm - cardSpacingMm * (columns - 1)) / columns;
  let cardHeightMm = cardWidthMm * heightPerWidth;
  if (rows * cardHeightMm + cardSpacingMm * (rows - 1) > roomHeightMm) {
    cardHeightMm = (roomHeightMm - cardSpacingMm * (rows - 1)) / rows;
    cardWidthMm = cardHeightMm / heightPerWidth;
  }

  const place = (count: number, size: number, room: number, index: number) =>
    count === 1
      ? cardSpacingMm + (room - size) / 2
      : cardSpacingMm + index * (size + (room - count * size) / (count - 1));

  const sheets: CardPlace[][] = [];
  for (let first = 0; first < cardCount; first += cardsPerSheet) {
    const onThisSheet = Math.min(cardsPerSheet, cardCount - first);
    sheets.push(
      Array.from({ length: onThisSheet }, (_unused, index) => ({
        xMm: place(columns, cardWidthMm, roomWidthMm, index % columns),
        yMm: place(
          rows,
          cardHeightMm,
          roomHeightMm,
          Math.floor(index / columns),
        ),
      })),
    );
  }
  return { cardWidthMm, cardHeightMm, sheets };
}
