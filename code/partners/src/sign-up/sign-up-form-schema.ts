import { z } from 'zod';
import {
  hasNameCharacters,
  maximumPasswordLength,
  maximumRestaurantNameLength,
  minimumPasswordLength,
  type FieldErrorText,
} from '@/forms/field-rules';

/** Built with the texts of the page's language, which the form shows under each field. */
export function signUpFormSchema(fieldErrorText: FieldErrorText) {
  return z
    .object({
      restaurantName: z
        .string()
        .trim()
        .min(1, { error: fieldErrorText('required') })
        .max(maximumRestaurantNameLength, { error: fieldErrorText('tooLong') })
        .refine(hasNameCharacters, {
          error: fieldErrorText('invalidCharacters'),
        }),
      email: z
        .string()
        .trim()
        .min(1, { error: fieldErrorText('required') })
        .pipe(z.email({ error: fieldErrorText('invalidEmail') })),
      password: z
        .string()
        .min(1, { error: fieldErrorText('required') })
        .min(minimumPasswordLength, { error: fieldErrorText('tooShort') })
        .max(maximumPasswordLength, { error: fieldErrorText('tooLong') }),
      passwordConfirmation: z
        .string()
        .min(1, { error: fieldErrorText('required') }),
    })
    .refine((values) => values.password === values.passwordConfirmation, {
      path: ['passwordConfirmation'],
      error: fieldErrorText('doesNotMatch'),
    });
}

export type SignUpFormValues = z.infer<ReturnType<typeof signUpFormSchema>>;
