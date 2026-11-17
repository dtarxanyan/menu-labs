import type { TimeWindowRequestBody } from '@menu-labs/shared/api';
import { IsNotEmpty, IsString } from 'class-validator';
import {
  NotSameAsStart,
  TimeOfDay,
} from '../../../common/time-of-day.decorator';

/**
 * `PUT …/time-window` — both ends, `"HH:MM"`; an end before the start runs across
 * midnight, an end equal to it is refused (SPEC-0002, FR11).
 */
export class TimeWindowRequest implements TimeWindowRequestBody {
  @IsNotEmpty()
  @IsString()
  @TimeOfDay()
  startsAt!: string;

  @IsNotEmpty()
  @IsString()
  @TimeOfDay()
  @NotSameAsStart()
  endsAt!: string;
}
