import { z } from 'zod';
import {
  hasNameCharacters,
  maximumAreaNameLength,
  type FieldErrorText,
} from '@/forms/field-rules';

/** Built with the texts of the page's language, which the form shows under each field. */
export function areaFormSchema(fieldErrorText: FieldErrorText) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, { error: fieldErrorText('required') })
      .max(maximumAreaNameLength, { error: fieldErrorText('tooLong') })
      .refine(hasNameCharacters, {
        error: fieldErrorText('invalidCharacters'),
      }),
    menuId: z.string(),
  });
}

export type AreaFormValues = z.infer<ReturnType<typeof areaFormSchema>>;
