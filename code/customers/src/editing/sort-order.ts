/**
 * The list with one item moved to a new sort order, by the API's own rule (SPEC-0002,
 * FR23): below 1 puts it first, past the end puts it last. Edit mode draws this at once,
 * before the API answers; the page read after the move replaces it with what is stored
 * (ML-0020 planning).
 */
export function movedInList<Item extends { id: string }>(
  items: readonly Item[],
  id: string,
  sortOrder: number,
): Item[] {
  const moved = items.find((item) => item.id === id);
  if (!moved) {
    return [...items];
  }
  const others = items.filter((item) => item !== moved);
  const index = Math.min(Math.max(sortOrder, 1), others.length + 1) - 1;
  return [...others.slice(0, index), moved, ...others.slice(index)];
}
