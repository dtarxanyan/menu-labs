import { changedSortOrders } from '../../../src/menu-management/changed-sort-orders';

describe('changedSortOrders', () => {
  it('keeps only the rows whose sort order changed, before and after', () => {
    const before = [
      { id: 'a', sortOrder: 1 },
      { id: 'b', sortOrder: 3 },
      { id: 'c', sortOrder: 4 },
    ];
    const after = [
      { id: 'a', sortOrder: 1 },
      { id: 'b', sortOrder: 2 },
      { id: 'c', sortOrder: 3 },
    ];

    expect(changedSortOrders(before, after)).toEqual({
      before: [
        { id: 'b', sortOrder: 3 },
        { id: 'c', sortOrder: 4 },
      ],
      after: [
        { id: 'b', sortOrder: 2 },
        { id: 'c', sortOrder: 3 },
      ],
    });
  });

  it('counts a row only after the edit as changed', () => {
    expect(changedSortOrders([], [{ id: 'a', sortOrder: 1 }])).toEqual({
      before: [],
      after: [{ id: 'a', sortOrder: 1 }],
    });
  });
});
