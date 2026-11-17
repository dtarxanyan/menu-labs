import {
  isInTimeWindow,
  timeOfDayIn,
} from '../../../src/menu-management/time-window';

describe('timeOfDayIn', () => {
  it.each([
    ['2026-11-17T03:30:00Z', 'Asia/Yerevan', '07:30'],
    ['2026-11-17T20:00:00Z', 'Asia/Yerevan', '00:00'],
    ['2026-11-17T21:01:00Z', 'Asia/Yerevan', '01:01'],
    ['2026-11-17T23:59:00Z', 'UTC', '23:59'],
    ['2026-07-01T12:00:00Z', 'Europe/Paris', '14:00'],
  ])('gives %s in %s as %s', (moment, timeZone, timeOfDay) => {
    expect(timeOfDayIn(timeZone, new Date(moment))).toBe(timeOfDay);
  });
});

describe('isInTimeWindow', () => {
  const breakfast = { startsAt: '08:00', endsAt: '12:00' };
  const bar = { startsAt: '22:00', endsAt: '02:00' };

  it.each([
    ['07:59', false],
    ['08:00', true],
    ['11:30', true],
    ['11:59', true],
    ['12:00', false],
  ])(
    'holds its start and not its end — 08:00–12:00 at %s: %s',
    (time, inside) => {
      expect(isInTimeWindow(breakfast, time)).toBe(inside);
    },
  );

  it.each([
    ['21:59', false],
    ['22:00', true],
    ['23:00', true],
    ['00:00', true],
    ['01:00', true],
    ['02:00', false],
    ['12:00', false],
  ])('runs across midnight — 22:00–02:00 at %s: %s', (time, inside) => {
    expect(isInTimeWindow(bar, time)).toBe(inside);
  });

  it('is always in with no window', () => {
    expect(isInTimeWindow(null, '03:00')).toBe(true);
  });
});
