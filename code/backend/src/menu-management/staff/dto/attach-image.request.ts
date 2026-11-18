import type { AttachImageRequestBody } from '@menu-labs/shared/api';
import { IsNotEmpty, IsUUID } from 'class-validator';

/**
 * `PUT /api/staff/dishes/:id/image`, `PUT /api/staff/categories/:id/image` — the image
 * just uploaded, from `POST /api/staff/images` (ADR-0024, step 4).
 */
export class AttachImageRequest implements AttachImageRequestBody {
  @IsNotEmpty()
  @IsUUID('7')
  imageId!: string;
}
