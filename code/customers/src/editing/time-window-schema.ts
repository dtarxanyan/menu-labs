import { z } from 'zod';
import type { FieldErrorText } from '@/forms/field-rules';

// "HH:MM", 24-hour — what the API takes (SPEC-0002, FR11).
const timeOfDay = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * A window of the day, or none — all day. Its end may come before its start (22:00 to
 * 02:00 runs across midnight); never the same time (SPEC-0002, FR11).
 */
export function timeWindowSchema(fieldErrorText: FieldErrorText) {
  const time = z
    .string()
    .regex(timeOfDay, { error: fieldErrorText('required') });
  return z
    .object({ startsAt: time, endsAt: time })
    .nullable()
    .superRefine((window, context) => {
      if (window && window.startsAt === window.endsAt) {
        context.addIssue({
          code: 'custom',
          path: ['endsAt'],
          message: fieldErrorText('sameAsStart'),
        });
      }
    });
}

/** Two windows are the same — both none, or the same ends. */
export function sameTimeWindow(
  first: { startsAt: string; endsAt: string } | null,
  second: { startsAt: string; endsAt: string } | null,
): boolean {
  return (
    first?.startsAt === second?.startsAt && first?.endsAt === second?.endsAt
  );
}
