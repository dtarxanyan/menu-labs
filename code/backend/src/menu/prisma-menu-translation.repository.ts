import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Language, MenuTranslation } from '../generated/prisma/client';
import type {
  MenuTranslationInput,
  MenuTranslationRepository,
} from './menu-translation.repository';

@Injectable()
export class PrismaMenuTranslationRepository implements MenuTranslationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createTranslations(
    translations: MenuTranslationInput[],
  ): Promise<void> {
    // No partnerId or restaurantId: the scope gives them.
    await this.prisma.client.menuTranslation.createMany({ data: translations });
  }

  saveTranslation(translation: MenuTranslationInput): Promise<MenuTranslation> {
    // One INSERT … ON CONFLICT: two saves at once cannot both insert.
    return this.prisma.client.menuTranslation.upsert({
      where: {
        menuId_language: {
          menuId: translation.menuId,
          language: translation.language,
        },
      },
      create: translation,
      update: {
        name: translation.name,
        description: translation.description,
      },
    });
  }

  async deleteTranslation(menuId: string, language: Language): Promise<void> {
    await this.prisma.client.menuTranslation.deleteMany({
      where: { menuId, language },
    });
  }
}
