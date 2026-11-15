import { IsUUID } from 'class-validator';

/** A route's `:id` — every id is a UUID v7. */
export class IdParams {
  @IsUUID('7')
  id!: string;
}
