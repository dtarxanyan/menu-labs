import { movedInList } from '@/editing/sort-order';

const fiveDishes = ['tan', 'coffee', 'water', 'juice', 'mojito'].map((id) => ({
  id,
}));
const ids = (items: { id: string }[]) => items.map((item) => item.id);

describe('movedInList', () => {
  // AC3 — five dishes: 9 typed for one puts it last, 0 for another puts it first
  it('puts an item past the end last, and one below 1 first', () => {
    const coffeeLast = movedInList(fiveDishes, 'coffee', 9);
    const juiceFirst = movedInList(coffeeLast, 'juice', 0);

    expect(ids(coffeeLast)).toEqual([
      'tan',
      'water',
      'juice',
      'mojito',
      'coffee',
    ]);
    expect(ids(juiceFirst)).toEqual([
      'juice',
      'tan',
      'water',
      'mojito',
      'coffee',
    ]);
  });

  it('puts an item at the place given, the others moving aside', () => {
    expect(ids(movedInList(fiveDishes, 'mojito', 2))).toEqual([
      'tan',
      'mojito',
      'coffee',
      'water',
      'juice',
    ]);
    expect(ids(movedInList(fiveDishes, 'tan', 3))).toEqual([
      'coffee',
      'water',
      'tan',
      'juice',
      'mojito',
    ]);
  });

  it('leaves the list as it is for an item not in it, and never changes the one given', () => {
    const moved = movedInList(fiveDishes, 'borscht', 1);

    expect(ids(moved)).toEqual(ids(fiveDishes));
    expect(moved).not.toBe(fiveDishes);
  });
});
