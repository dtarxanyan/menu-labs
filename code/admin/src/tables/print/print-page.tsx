import { Button } from '@menu-labs/shared/ui/components/button';
import { ChevronLeft, Printer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslations } from 'use-intl';
import {
  readCardsPerSheet,
  rememberCardsPerSheet,
} from '@/tables/print/cards-per-sheet';
import {
  cardsPerSheetChoices,
  layOutSheets,
  sheetHeightMm,
  sheetWidthMm,
  type CardsPerSheet,
} from '@/tables/print/sheet-layout';
import { TableCard } from '@/tables/print/table-card';
import { tableNameIn } from '@/tables/print/table-name';
import { usePrintCards, type PrintScope } from '@/tables/print/use-print-cards';

/** The A size a card has with each choice (SPEC-0003, FR14). */
const cardSizeNames: Record<CardsPerSheet, string> = {
  1: 'A4',
  2: 'A5',
  4: 'A6',
  8: 'A7',
};

/** The print page's own address, under "Tables" (planning ML-0030). */
export const printPagePath = '/tables/print';

/** `?area=<id>`, `?table=<id>`, or neither for every table. */
export function printPageAddress(scope: PrintScope): string {
  if (scope.kind === 'area') {
    return `${printPagePath}?area=${encodeURIComponent(scope.areaId)}`;
  }
  if (scope.kind === 'table') {
    return `${printPagePath}?table=${encodeURIComponent(scope.spotId)}`;
  }
  return printPagePath;
}

function scopeFrom(searchParams: URLSearchParams): PrintScope {
  const spotId = searchParams.get('table');
  if (spotId) {
    return { kind: 'table', spotId };
  }
  const areaId = searchParams.get('area');
  if (areaId) {
    return { kind: 'area', areaId };
  }
  return { kind: 'all' };
}

/**
 * The cards of one table, one area or every table, laid out on A4 sheets as they will
 * print; the browser's own dialog prints them or saves a PDF (SPEC-0003, FR14). Sizes are
 * in millimetres, so the screen and the paper agree; only the sheets print.
 */
export function PrintPage() {
  const translate = useTranslations('tables');
  const translateCommon = useTranslations('common');
  const [searchParams] = useSearchParams();
  const scope = scopeFrom(searchParams);
  const printCards = usePrintCards(scope);
  const [cardsPerSheet, setCardsPerSheet] =
    useState<CardsPerSheet>(readCardsPerSheet);

  const title =
    scope.kind === 'table' &&
    printCards.status === 'loaded' &&
    printCards.cards[0]
      ? translate('printTitleTable', { number: printCards.cards[0].number })
      : scope.kind === 'area' &&
          printCards.status === 'loaded' &&
          printCards.areaName !== null
        ? translate('printTitleArea', { name: printCards.areaName })
        : translate('printTitleAll');
  useEffect(() => {
    document.title = title;
  }, [title]);

  const cards = printCards.status === 'loaded' ? printCards.cards : [];
  const layout = useMemo(
    () => layOutSheets(cards.length, cardsPerSheet),
    [cards.length, cardsPerSheet],
  );
  const tableName = useMemo(
    () =>
      printCards.status === 'loaded'
        ? tableNameIn(printCards.restaurant.language)
        : null,
    [printCards],
  );

  function choose(choice: CardsPerSheet) {
    setCardsPerSheet(choice);
    rememberCardsPerSheet(choice);
  }

  const backLink = (
    <Link
      to="/tables"
      className="inline-flex h-11 items-center gap-1.5 text-sm text-muted-foreground sm:h-8"
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      {translate('pageTitle')}
    </Link>
  );

  if (printCards.status === 'loading') {
    return <p>{translateCommon('loading')}</p>;
  }
  if (printCards.status === 'failed') {
    return (
      <div className="flex flex-col items-start gap-4">
        {backLink}
        <p role="alert" className="text-sm text-destructive">
          {translateCommon('formErrors.somethingWentWrong')}
        </p>
      </div>
    );
  }
  if (cards.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        {backLink}
        <p>{translate('nothingToPrint')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 print:block">
      {/* The page's own size and no margin of the browser's: the sheets carry their own. */}
      <style>{'@page { size: A4; margin: 0; }'}</style>
      <div className="flex flex-col gap-3 print:hidden">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <div className="flex min-w-0 flex-auto flex-col gap-1">
            {backLink}
            <h1 className="text-2xl font-semibold">{title}</h1>
            <p className="text-sm text-muted-foreground">
              {translate('printCount', {
                cards: cards.length,
                sheets: layout.sheets.length,
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-4 max-sm:w-full">
            <div className="flex flex-col gap-1 max-sm:w-full">
              <span
                id="cards-per-sheet"
                className="text-sm text-muted-foreground"
              >
                {translate('cardsPerSheet')}
              </span>
              <div
                role="group"
                aria-labelledby="cards-per-sheet"
                className="flex gap-1 rounded-lg border bg-background p-1"
              >
                {cardsPerSheetChoices.map((choice) => (
                  <Button
                    key={choice}
                    type="button"
                    variant={choice === cardsPerSheet ? 'default' : 'ghost'}
                    aria-pressed={choice === cardsPerSheet}
                    className="h-11 min-w-12 flex-1 sm:h-9"
                    onClick={() => choose(choice)}
                  >
                    {choice}
                  </Button>
                ))}
              </div>
              <span className="text-sm text-muted-foreground">
                {translate('cardSize', {
                  size: cardSizeNames[cardsPerSheet],
                  width: Math.round(layout.cardWidthMm),
                  height: Math.round(layout.cardHeightMm),
                })}
              </span>
            </div>
            <Button
              type="button"
              className="h-11 max-sm:w-full sm:mb-6"
              onClick={() => window.print()}
            >
              <Printer aria-hidden="true" />
              {translate('print')}
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {translate('printHint')}
        </p>
      </div>
      {/* A sheet prints a millimetre short of A4: a rounding up would push a blank page
          after every sheet, and no card comes within 5 mm of the bottom. */}
      <div className="flex flex-col items-center gap-8 print:block">
        {layout.sheets.map((places, sheetIndex) => (
          <figure
            key={sheetIndex}
            className="m-0 flex flex-col items-center gap-2 print:block print:break-after-page print:last:break-after-auto"
          >
            <div
              data-sheet={sheetIndex + 1}
              className="relative overflow-hidden bg-white shadow-md max-sm:[zoom:0.42] print:!h-[296mm] print:shadow-none print:[zoom:1]"
              style={{
                width: `${sheetWidthMm}mm`,
                height: `${sheetHeightMm}mm`,
              }}
            >
              {places.map((place, placeIndex) => {
                const card = cards[sheetIndex * cardsPerSheet + placeIndex];
                return (
                  <div
                    key={card.id}
                    className="absolute outline-1 outline-[#c4c4c4] outline-dashed"
                    style={{ left: `${place.xMm}mm`, top: `${place.yMm}mm` }}
                  >
                    <TableCard
                      card={card}
                      restaurantName={printCards.restaurant.name}
                      tableName={tableName ? tableName(card.number) : ''}
                      widthMm={layout.cardWidthMm}
                      heightMm={layout.cardHeightMm}
                    />
                  </div>
                );
              })}
            </div>
            <figcaption className="text-sm text-muted-foreground print:hidden">
              {translate('sheetNumber', {
                number: sheetIndex + 1,
                count: layout.sheets.length,
              })}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
