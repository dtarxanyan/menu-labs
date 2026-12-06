import { z } from 'zod';
import {
  fewestSpots,
  mostSpots,
  type FieldErrorText,
} from '@/forms/field-rules';

/**
 * How many tables, their area and their menu — never a name: a table's number is its
 * only name, and the API gives it (SPEC-0003, FR4, FR6). The quantity is the field's text,
 * checked here and sent as a number.
 */
export function addSpotsSchema(fieldErrorText: FieldErrorText) {
  return z.object({
    quantity: z
      .string()
      .trim()
      .min(1, { error: fieldErrorText('required') })
      .regex(/^\d+$/, { error: fieldErrorText('isInt') })
      .refine((quantity) => Number(quantity) >= fewestSpots, {
        error: fieldErrorText('min'),
      })
      .refine((quantity) => Number(quantity) <= mostSpots, {
        error: fieldErrorText('max'),
      }),
    areaId: z.string(),
    menuId: z.string(),
  });
}

export type AddSpotsValues = z.infer<ReturnType<typeof addSpotsSchema>>;
