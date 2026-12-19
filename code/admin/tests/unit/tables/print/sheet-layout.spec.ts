import {
  cardSpacingMm,
  cardsPerSheetChoices,
  layOutSheets,
  sheetHeightMm,
  sheetWidthMm,
} from '@/tables/print/sheet-layout';

// Rounding in the sums below, a thousandth of a millimetre.
const tolerance = 1e-6;

describe('layOutSheets', () => {
  // AC3 — ten tables make 10, 5, 3 and 2 sheets
  it.each([
    [1, 10],
    [2, 5],
    [4, 3],
    [8, 2],
  ] as const)(
    'puts ten cards %s to a sheet on %s sheets',
    (perSheet, sheetCount) => {
      const { sheets } = layOutSheets(10, perSheet);

      expect(sheets).toHaveLength(sheetCount);
      expect(
        sheets.slice(0, -1).every((sheet) => sheet.length === perSheet),
      ).toBe(true);
    },
  );

  // AC2 — six cards, four to a sheet: four on the first, two on the second, A6
  it('puts six cards four and two, each an A6 standing up', () => {
    const { sheets, cardWidthMm, cardHeightMm } = layOutSheets(6, 4);

    expect(sheets.map((sheet) => sheet.length)).toEqual([4, 2]);
    expect(cardHeightMm / cardWidthMm).toBeCloseTo(Math.SQRT2);
    expect(cardWidthMm).toBeLessThanOrEqual(105);
    expect(cardWidthMm).toBeGreaterThan(90);
  });

  it('lays a card across the sheet with 2 and 8, upright with 1 and 4', () => {
    for (const perSheet of cardsPerSheetChoices) {
      const { cardWidthMm, cardHeightMm } = layOutSheets(perSheet, perSheet);
      const across = perSheet === 2 || perSheet === 8;

      expect(
        across ? cardWidthMm / cardHeightMm : cardHeightMm / cardWidthMm,
      ).toBeCloseTo(Math.SQRT2);
    }
  });

  // AC3 — at least 5 mm from the edge and from the next card
  it.each(cardsPerSheetChoices.map((perSheet) => [perSheet]))(
    'keeps every card at least 5 mm from the edge and the next, %s to a sheet',
    (perSheet) => {
      const { sheets, cardWidthMm, cardHeightMm } = layOutSheets(
        perSheet,
        perSheet,
      );
      const cards = sheets[0].map(({ xMm, yMm }) => ({
        left: xMm,
        top: yMm,
        right: xMm + cardWidthMm,
        bottom: yMm + cardHeightMm,
      }));

      for (const card of cards) {
        expect(card.left).toBeGreaterThanOrEqual(cardSpacingMm - tolerance);
        expect(card.top).toBeGreaterThanOrEqual(cardSpacingMm - tolerance);
        expect(sheetWidthMm - card.right).toBeGreaterThanOrEqual(
          cardSpacingMm - tolerance,
        );
        expect(sheetHeightMm - card.bottom).toBeGreaterThanOrEqual(
          cardSpacingMm - tolerance,
        );
      }
      for (const first of cards) {
        for (const second of cards) {
          if (first === second) continue;
          const apartAcross = Math.max(
            second.left - first.right,
            first.left - second.right,
          );
          const apartDown = Math.max(
            second.top - first.bottom,
            first.top - second.bottom,
          );
          expect(Math.max(apartAcross, apartDown)).toBeGreaterThanOrEqual(
            cardSpacingMm - tolerance,
          );
        }
      }
    },
  );

  it('shares the room left over between the cards, edge cards on the 5 mm line', () => {
    const { sheets, cardWidthMm } = layOutSheets(4, 4);
    const [topLeft, topRight] = sheets[0];

    expect(topLeft.xMm).toBeCloseTo(cardSpacingMm);
    expect(topRight.xMm + cardWidthMm).toBeCloseTo(
      sheetWidthMm - cardSpacingMm,
    );
  });

  it('gives no sheet for no cards', () => {
    expect(layOutSheets(0, 4).sheets).toEqual([]);
  });
});
