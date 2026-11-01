import { registerDecorator, type ValidationOptions } from 'class-validator';

/** The value must equal another property of the same DTO — a password's confirmation. */
export function MatchesProperty(
  otherPropertyName: string,
  validationOptions?: ValidationOptions,
) {
  return (dto: object, propertyName: string): void => {
    registerDecorator({
      name: 'matchesProperty',
      target: dto.constructor,
      propertyName,
      constraints: [otherPropertyName],
      options: validationOptions,
      validator: {
        validate(value, validationArguments) {
          const otherValue = (
            validationArguments?.object as Record<string, unknown>
          )[otherPropertyName];
          return value === otherValue;
        },
      },
    });
  };
}
