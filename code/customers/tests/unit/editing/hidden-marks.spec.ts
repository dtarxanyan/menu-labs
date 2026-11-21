import {
  categoryMarks,
  dishMarks,
  type MarkTexts,
} from '@/editing/hidden-marks';
import { staffMenu } from '../../support/staff-menu';

const texts: MarkTexts = {
  dishHidden: 'Hidden from guests',
  categoryHidden: 'Hidden from guests',
  hiddenInThisMenu: 'Hidden in this menu',
  outsideTimeWindow: ({ startsAt, endsAt }) =>
    `Outside its time · ${startsAt}–${endsAt}`,
  empty: 'Empty — guests do not see it',
};

describe('the marks of what a guest does not see', () => {
  it('draws a category outside its time with a clock and its window', () => {
    const [breakfast] = staffMenu().categories;

    expect(categoryMarks(breakfast, texts)).toEqual([
      { reason: 'outsideTimeWindow', text: 'Outside its time · 08:00–12:00' },
    ]);
  });

  it("takes the place's window over the category's own (FR10)", () => {
    const [breakfast] = staffMenu().categories;
    breakfast.place.timeWindow = { startsAt: '07:00', endsAt: '11:00' };

    expect(categoryMarks(breakfast, texts)[0].text).toBe(
      'Outside its time · 07:00–11:00',
    );
  });

  it('keeps every reason, in the order the API gives', () => {
    const [breakfast] = staffMenu().categories;
    breakfast.hiddenFromGuestsBecause = ['hidden', 'hiddenInThisMenu', 'empty'];

    expect(categoryMarks(breakfast, texts)).toEqual([
      { reason: 'hidden', text: 'Hidden from guests' },
      { reason: 'hidden', text: 'Hidden in this menu' },
      { reason: 'empty', text: 'Empty — guests do not see it' },
    ]);
  });

  it('marks a hidden dish, and a dish a guest sees not at all', () => {
    expect(dishMarks(['hidden'], texts)).toEqual([
      { reason: 'hidden', text: 'Hidden from guests' },
    ]);
    expect(dishMarks([], texts)).toEqual([]);
  });
});
