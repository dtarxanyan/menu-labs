import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { DishTranslation, Language } from '../generated/prisma/client';
import type {
  DishTranslationInput,
  DishTranslationRepository,
} from './dish-translation.repository';

@Injectable()
export class PrismaDishTranslationRepository implements DishTranslationRepository {
  constructor(private readonly prisma: PrismaService) {}

  saveTranslation(translation: DishTranslationInput): Promise<DishTranslation> {
    // One INSERT … ON CONFLICT: two saves at once cannot both insert.
    return this.prisma.client.dishTranslation.upsert({
      where: {
        dishId_language: {
          dishId: translation.dishId,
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

  async deleteTranslation(dishId: string, language: Language): Promise<void> {
    await this.prisma.client.dishTranslation.deleteMany({
      where: { dishId, language },
    });
  }
}
