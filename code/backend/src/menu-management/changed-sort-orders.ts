/**
 * The rows whose sort order an edit changed, before and after — what the history keeps
 * of shifted neighbours (nest-dev.md, An edit's history).
 */
export function changedSortOrders<
  Row extends { id: string; sortOrder: number },
>(rowsBefore: Row[], rowsAfter: Row[]): { before: Row[]; after: Row[] } {
  const sortOrderBefore = new Map(
    rowsBefore.map((row) => [row.id, row.sortOrder]),
  );
  const after = rowsAfter.filter(
    (row) => sortOrderBefore.get(row.id) !== row.sortOrder,
  );
  const changedIds = new Set(after.map((row) => row.id));
  return {
    before: rowsBefore.filter((row) => changedIds.has(row.id)),
    after,
  };
}
