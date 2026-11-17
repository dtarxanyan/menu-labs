import type { DishPriceRequestBody } from '@menu-labs/shared/api';
import { IsInt, IsNotEmpty, Max, Min } from 'class-validator';

/** The highest price, in the restaurant's currency (SPEC-0002, FR7). */
export const maximumPrice = 10_000_000;

/**
 * `PUT /api/staff/dishes/:id/price` — a whole number from 0 to 10 000 000: none fails as
 * `required`, 1.5 as `isInt`, -1 as `min`, 10 000 001 as `max` (SPEC-0002, FR7).
 */
export class DishPriceRequest implements DishPriceRequestBody {
  @IsNotEmpty()
  @IsInt()
  @Min(0)
  @Max(maximumPrice)
  price!: number;
}
