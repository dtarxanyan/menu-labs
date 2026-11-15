import type { Language, MenuTranslation } from '../generated/prisma/client';

/** A menu's texts in one language, as they are written. */
export type MenuTranslationInput = {
  menuId: string;
  language: Language;
  name: string;
  description: string | null;
};

export interface MenuTranslationRepository {
  /** Several languages of one menu at once, in the restaurant in scope. */
  createTranslations(translations: MenuTranslationInput[]): Promise<void>;

  /** A menu's texts in one language — written over if that language has some. */
  saveTranslation(translation: MenuTranslationInput): Promise<MenuTranslation>;

  /** Removes a menu's texts in one language; nothing when it has none. */
  deleteTranslation(menuId: string, language: Language): Promise<void>;
}

export const menuTranslationRepositoryToken = Symbol(
  'MenuTranslationRepository',
);
