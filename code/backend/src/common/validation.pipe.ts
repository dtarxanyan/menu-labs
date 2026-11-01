import { ValidationPipe, type ValidationError } from '@nestjs/common';
import { ValidationFailedError } from './errors/validation-failed.error';

// class-validator's constraint names → our codes (nest-dev.md, Error Handling). A
// constraint missing here keeps its own name.
const codesByConstraint: Record<string, string> = {
  isNotEmpty: 'required',
  isString: 'notText',
  isEmail: 'invalidEmail',
  minLength: 'tooShort',
  maxLength: 'tooLong',
  matchesProperty: 'doesNotMatch',
};

/** Each failing field, by its path, with the codes of the checks it failed. */
export function fieldCodesFrom(
  validationErrors: ValidationError[],
  parentPath = '',
): Record<string, string[]> {
  const fieldCodes: Record<string, string[]> = {};
  for (const validationError of validationErrors) {
    const path = parentPath
      ? `${parentPath}.${validationError.property}`
      : validationError.property;
    const constraintNames = Object.keys(validationError.constraints ?? {});
    if (constraintNames.length > 0) {
      // A missing value also fails every other check on it; only "required" says why.
      fieldCodes[path] = constraintNames.includes('isNotEmpty')
        ? [codesByConstraint.isNotEmpty]
        : constraintNames.map((name) => codesByConstraint[name] ?? name);
    }
    Object.assign(
      fieldCodes,
      fieldCodesFrom(validationError.children ?? [], path),
    );
  }
  return fieldCodes;
}

/** The one pipe for every input (nest-dev.md, Request Handling & Validation). */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    // A field the DTO does not name is dropped, never used (ML-0006, AC6).
    whitelist: true,
    transform: true,
    exceptionFactory: (validationErrors) =>
      new ValidationFailedError(fieldCodesFrom(validationErrors)),
  });
}
