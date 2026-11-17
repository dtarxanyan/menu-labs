import type { TimeWindow } from '../common/time-of-day';

/**
 * The time of day at `moment` in `timeZone`, as `"HH:MM"`, 24-hour — "now" for the time
 * windows, in the restaurant's own zone (SPEC-0002, FR11). Built-in `Intl`, no library
 * (ML-0016 planning).
 */
export function timeOfDayIn(timeZone: string, moment: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    // `h23`, so midnight is 00, never 24.
    hourCycle: 'h23',
  }).formatToParts(moment);
  const partOf = (type: 'hour' | 'minute') =>
    parts.find((part) => part.type === type)?.value;
  return `${partOf('hour')}:${partOf('minute')}`;
}

/**
 * Whether `timeOfDay` is in the window: it holds its start and not its end, so 08:00–12:00
 * is in at 08:00 and out at 12:00; one whose end comes before its start runs across
 * midnight. No window, always in (SPEC-0002, FR11; ML-0016 planning).
 */
export function isInTimeWindow(
  window: TimeWindow | null,
  timeOfDay: string,
): boolean {
  if (!window) {
    return true;
  }
  // `"HH:MM"` strings order as the times do.
  return window.startsAt < window.endsAt
    ? timeOfDay >= window.startsAt && timeOfDay < window.endsAt
    : timeOfDay >= window.startsAt || timeOfDay < window.endsAt;
}
