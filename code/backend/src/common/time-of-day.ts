/**
 * One window a day in the restaurant's time zone, each end a time of day as `"HH:MM"`,
 * 24-hour (SPEC-0002, FR11). The end may be before the start: 22:00 to 02:00 runs across
 * midnight.
 */
export type TimeWindow = { startsAt: string; endsAt: string };

// A Postgres `time` reaches Prisma as a Date on 1 January 1970, UTC; only its time counts.
const dayOfTimeColumns = '1970-01-01';

/** `"08:00"` as the Date a `time` column takes. */
export function timeOfDayToDate(timeOfDay: string): Date {
  return new Date(`${dayOfTimeColumns}T${timeOfDay}:00.000Z`);
}

/** The Date a `time` column gives, as `"08:00"`. */
export function dateToTimeOfDay(date: Date): string {
  return date.toISOString().slice(11, 16);
}

/** A window as its two columns, or two nulls for none. */
export function timeWindowColumns(window: TimeWindow | null): {
  windowStartsAt: Date | null;
  windowEndsAt: Date | null;
} {
  return {
    windowStartsAt: window ? timeOfDayToDate(window.startsAt) : null,
    windowEndsAt: window ? timeOfDayToDate(window.endsAt) : null,
  };
}

/** A row's window as the API gives it, or null for none. */
export function timeWindowFromColumns(row: {
  windowStartsAt: Date | null;
  windowEndsAt: Date | null;
}): TimeWindow | null {
  return row.windowStartsAt && row.windowEndsAt
    ? {
        startsAt: dateToTimeOfDay(row.windowStartsAt),
        endsAt: dateToTimeOfDay(row.windowEndsAt),
      }
    : null;
}
