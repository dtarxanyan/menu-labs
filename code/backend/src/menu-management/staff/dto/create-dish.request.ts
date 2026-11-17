import type { CreateDishRequestBody } from '@menu-labs/shared/api';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { maximumPrice } from './dish-price.request';
import { DishTextFields } from './dish-text.fields';

/**
 * `POST /api/staff/dishes` — its texts in the restaurant's language (SPEC-0002, FR8), its
 * price, and the category to put it in, if any.
 */
export class CreateDishRequest
  extends DishTextFields
  implements CreateDishRequestBody
{
  // As `DishPriceRequest`: a class extends only one other.
  @IsNotEmpty()
  @IsInt()
  @Min(0)
  @Max(maximumPrice)
  price!: number;

  @IsOptional()
  @IsUUID('7')
  categoryId?: string;
}
