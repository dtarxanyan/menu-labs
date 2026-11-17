import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { CategoryTranslation, Language } from '../generated/prisma/client';
import type {
  CategoryTranslationInput,
  CategoryTranslationRepository,
} from './category-translation.repository';

@Injectable()
export class PrismaCategoryTranslationRepository implements CategoryTranslationRepository {
  constructor(private readonly prisma: PrismaService) {}

  saveTranslation(
    translation: CategoryTranslationInput,
  ): Promise<CategoryTranslation> {
    // One INSERT … ON CONFLICT: two saves at once cannot both insert.
    return this.prisma.client.categoryTranslation.upsert({
      where: {
        categoryId_language: {
          categoryId: translation.categoryId,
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

  async deleteTranslation(
    categoryId: string,
    language: Language,
  ): Promise<void> {
    await this.prisma.client.categoryTranslation.deleteMany({
      where: { categoryId, language },
    });
  }
}
