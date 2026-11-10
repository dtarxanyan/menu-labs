import { z } from 'zod';
import {
  maximumPasswordLength,
  type FieldErrorText,
} from '@/forms/field-rules';

/** Built with the texts of the page's language, which the form shows under each field. */
export function signInFormSchema(fieldErrorText: FieldErrorText) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, { error: fieldErrorText('required') })
      .pipe(z.email({ error: fieldErrorText('invalidEmail') })),
    // No lower limit, as in the API: a short password is a wrong password, and gets the
    // same answer as any other (SPEC-0001, FR8).
    password: z
      .string()
      .min(1, { error: fieldErrorText('required') })
      .max(maximumPasswordLength, { error: fieldErrorText('tooLong') }),
  });
}

export type SignInFormValues = z.infer<ReturnType<typeof signInFormSchema>>;
