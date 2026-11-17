import { IsEnum } from 'class-validator';
import { IdParams } from '../../../common/dto/id.params';
import { Language } from '../../../generated/prisma/client';

/** `/api/staff/dishes/:id/texts/:language` — a language the platform keeps texts in. */
export class DishTextsParams extends IdParams {
  @IsEnum(Language)
  language!: Language;
}
