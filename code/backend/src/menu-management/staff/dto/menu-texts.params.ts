import { IsEnum } from 'class-validator';
import { IdParams } from '../../../common/dto/id.params';
import { Language } from '../../../generated/prisma/client';

/** `/api/staff/menus/:id/texts/:language` — a language the platform keeps texts in. */
export class MenuTextsParams extends IdParams {
  @IsEnum(Language)
  language!: Language;
}
