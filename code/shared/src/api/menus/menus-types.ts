// The `menu` module's endpoints (SPEC-0002). The API's DTOs implement these and its
// answers carry them, so a field that drifts fails a build on either side (ADR-0021).
import type { LanguageCode } from '@menu-labs/shared/api/language';

/**
 * A menu's name and description in one language. A description of only spaces counts as
 * none.
 */
export type MenuTextsRequestBody = {
  name: string;
  description?: string;
};

/** `POST /api/menus` — a new menu, its texts in the restaurant's language. */
export type CreateMenuRequestBody = MenuTextsRequestBody;

/** `POST /api/menus` — the new menu, and the slug of its address `/menu/<slug>`. */
export type CreatedMenuData = {
  id: string;
  slug: string;
};

/** A record's texts in one language. */
export type MenuTexts = {
  name: string;
  description: string | null;
};

/** Texts by language: only the languages filled in have an entry. */
export type LocalizedTexts = Partial<Record<LanguageCode, MenuTexts>>;

/** `GET /api/menus/:id/texts` — every language of one menu, for its edit form. */
export type MenuTextsData = {
  texts: LocalizedTexts;
};
