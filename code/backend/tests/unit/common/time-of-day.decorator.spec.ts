import { validate } from 'class-validator';
import {
  NotSameAsStart,
  TimeOfDay,
} from '../../../src/common/time-of-day.decorator';

class Window {
  @TimeOfDay()
  startsAt!: unknown;

  @TimeOfDay()
  @NotSameAsStart()
  endsAt!: unknown;
}

const codesFor = async (startsAt: unknown, endsAt: unknown) =>
  Object.fromEntries(
    (await validate(Object.assign(new Window(), { startsAt, endsAt }))).map(
      (error) => [error.property, Object.keys(error.constraints ?? {})],
    ),
  );

describe('TimeOfDay', () => {
  it.each([
    ['midnight', '00:00'],
    ['the last minute of a day', '23:59'],
    ['a morning', '08:30'],
  ])('accepts %s', async (_case, time) => {
    await expect(codesFor(time, '12:00')).resolves.toEqual({});
  });

  it.each([
    ['an hour past 23', '24:00'],
    ['a minute past 59', '08:60'],
    ['one digit for the hour', '8:00'],
    ['seconds', '08:00:00'],
    ['twelve-hour', '08:00 AM'],
  ])('refuses %s with invalidTime', async (_case, time) => {
    await expect(codesFor(time, '12:00')).resolves.toEqual({
      startsAt: ['invalidTime'],
    });
  });

  it('leaves an empty value and one that is not text to their own checks', async () => {
    await expect(codesFor('', '12:00')).resolves.toEqual({});
    await expect(codesFor(800, '12:00')).resolves.toEqual({});
  });
});

describe('NotSameAsStart', () => {
  // AC4 — a window whose start equals its end
  it('refuses an end equal to the start with sameAsStart', async () => {
    await expect(codesFor('08:00', '08:00')).resolves.toEqual({
      endsAt: ['sameAsStart'],
    });
  });

  it('accepts an end before the start: the window runs across midnight', async () => {
    await expect(codesFor('22:00', '02:00')).resolves.toEqual({});
  });
});
