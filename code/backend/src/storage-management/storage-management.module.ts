import { Module } from '@nestjs/common';
import { ImagesModule } from '../images/images.module';
import { StaffImageController } from './staff/staff-image.controller';

/**
 * The routes of the platform's files, put together from `images` (and later other users
 * of `storage`). A management module (ADR-0027): its routes need the signed-in person,
 * which a plain module does not know (ML-0017). Attaching an image to a dish or a
 * category is `menu-management`'s.
 */
@Module({
  imports: [ImagesModule],
  controllers: [StaffImageController],
})
export class StorageManagementModule {}
