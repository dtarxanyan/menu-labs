import type { DishTranslation, Language } from '../generated/prisma/client';

/** A dish's texts in one language, as they are written. */
export type DishTranslationInput = {
  dishId: string;
  language: Language;
  name: string;
  description: string | null;
};

export interface DishTranslationRepository {
  /** A dish's texts in one language — written over if that language has some. */
  saveTranslation(translation: DishTranslationInput): Promise<DishTranslation>;

  /** Removes a dish's texts in one language; nothing when it has none. */
  deleteTranslation(dishId: string, language: Language): Promise<void>;
}

export const dishTranslationRepositoryToken = Symbol(
  'DishTranslationRepository',
);
