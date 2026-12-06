import { z } from 'zod';
import {
  fewestSpots,
  hasNameCharacters,
  maximumAreaNameLength,
  mostSpots,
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
    // How many tables to make in a new area: none when left empty (SPEC-0003, FR2).
    spotCount: z
      .string()
      .trim()
      .regex(/^\d*$/, { error: fieldErrorText('isInt') })
      .refine((count) => count === '' || Number(count) >= fewestSpots, {
        error: fieldErrorText('min'),
      })
      .refine((count) => count === '' || Number(count) <= mostSpots, {
        error: fieldErrorText('max'),
      }),
  });
}

export type AreaFormValues = z.infer<ReturnType<typeof areaFormSchema>>;
