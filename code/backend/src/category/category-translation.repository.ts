import type { CategoryTranslation, Language } from '../generated/prisma/client';

/** A category's texts in one language, as they are written. */
export type CategoryTranslationInput = {
  categoryId: string;
  language: Language;
  name: string;
  description: string | null;
};

export interface CategoryTranslationRepository {
  /** A category's texts in one language — written over if that language has some. */
  saveTranslation(
    translation: CategoryTranslationInput,
  ): Promise<CategoryTranslation>;

  /** Removes a category's texts in one language; nothing when it has none. */
  deleteTranslation(categoryId: string, language: Language): Promise<void>;
}

export const categoryTranslationRepositoryToken = Symbol(
  'CategoryTranslationRepository',
);
