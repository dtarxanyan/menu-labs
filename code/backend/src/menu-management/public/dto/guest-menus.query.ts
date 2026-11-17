import { IsOptional, IsString } from 'class-validator';

/**
 * `GET /api/public/menus?slug=bar` — one menu, by the slug of its address `/menu/<slug>`;
 * without it, the home page's list (ML-0016 planning).
 */
export class GuestMenusQuery {
  @IsOptional()
  @IsString()
  slug?: string;
}
