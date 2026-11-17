import { registerDecorator, type ValidationOptions } from 'class-validator';

// `HH:MM`, 24-hour, 00:00 to 23:59 (SPEC-0002, FR11).
const timeOfDayPattern = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * A time of day as `"HH:MM"`, else the code `invalidTime`. An empty value is left to
 * `@IsNotEmpty()`, so it gets only `required`.
 */
export function TimeOfDay(validationOptions?: ValidationOptions) {
  return (dto: object, propertyName: string): void => {
    registerDecorator({
      name: 'invalidTime',
      target: dto.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value) {
          return (
            typeof value !== 'string' ||
            value === '' ||
            timeOfDayPattern.test(value)
          );
        },
      },
    });
  };
}

/**
 * A window's end differs from its start, else the code `sameAsStart`: a window that
 * starts where it ends is refused (SPEC-0002, FR11).
 */
export function NotSameAsStart(validationOptions?: ValidationOptions) {
  return (dto: object, propertyName: string): void => {
    registerDecorator({
      name: 'sameAsStart',
      target: dto.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value, validationArguments) {
          const startsAt = (
            validationArguments?.object as { startsAt?: unknown }
          ).startsAt;
          return value !== startsAt;
        },
      },
    });
  };
}
