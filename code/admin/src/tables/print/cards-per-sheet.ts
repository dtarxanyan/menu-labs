import {
  cardsPerSheetChoices,
  type CardsPerSheet,
} from '@/tables/print/sheet-layout';

/** Where this browser keeps the last choice (planning ML-0030). */
export const cardsPerSheetStorageKey = 'tableCardsPerSheet';

/** Four to a sheet until the person chooses otherwise (SPEC-0003, FR14). */
export const defaultCardsPerSheet: CardsPerSheet = 4;

/** The choice this browser remembers, or 4 when there is none or it is not one of ours. */
export function readCardsPerSheet(): CardsPerSheet {
  const stored = Number(readStored());
  return (
    cardsPerSheetChoices.find((choice) => choice === stored) ??
    defaultCardsPerSheet
  );
}

export function rememberCardsPerSheet(cardsPerSheet: CardsPerSheet): void {
  try {
    window.localStorage.setItem(cardsPerSheetStorageKey, String(cardsPerSheet));
  } catch {
    // A browser that refuses storage still prints; it only forgets the choice.
  }
}

function readStored(): string | null {
  try {
    return window.localStorage.getItem(cardsPerSheetStorageKey);
  } catch {
    return null;
  }
}
