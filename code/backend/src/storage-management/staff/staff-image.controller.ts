import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { SignedInStaff } from '../../auth/signed-in-staff.decorator';
import { ImageService } from '../../images/image.service';
import { CreatedImageResponse } from './dto/created-image.response';

/** A restaurant's images, for its signed-in staff (ADR-0028). */
@Controller('staff/images')
export class StaffImageController {
  constructor(private readonly imageService: ImageService) {}

  /**
   * An upload, before the file: no record is named — the right over a dish or a category
   * is checked when the image is attached to it (ADR-0024, as noted in ML-0017).
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @SignedInStaff() signedInStaff: SignedInStaff,
  ): Promise<CreatedImageResponse> {
    return new CreatedImageResponse(
      await this.imageService.createUpload(signedInStaff.identityId),
    );
  }
}
