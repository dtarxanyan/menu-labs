import type { ComponentVariantName } from '@menu-labs/shared/api/menus/component-variants-types';
import type { ComponentType, ReactNode } from 'react';
import type { DishView } from '@menu-labs/shared/ui/sections/dish/dish';
import type { MenuImageSource } from '@menu-labs/shared/ui/sections/image/menu-image';

import { StandardDishList } from '@menu-labs/shared/ui/sections/dish-list/standard-dish-list';

/** A category of the menu as the list draws it. */
export type DishListCategory = {
  id: string;
  name: string;
  description: string | null;
  /** "4 блюда": the dishes a guest sees in it, counted and worded by the app. */
  dishCountText: string;
  /** Its photo at the cover's size, or none. */
  cover: MenuImageSource | null;
  /** Its dishes, already drawn — each by the dish's variant. */
  dishes: ReactNode;
  /** Edit mode's: its tools, the veil over its cover, its marks, what follows its dishes. */
  tools?: ReactNode;
  veil?: ReactNode;
  badges?: ReactNode;
  after?: ReactNode;
};

export type DishListProps = {
  view: DishView;
  categories: DishListCategory[];
  /** Shown with no category: "Nothing in this menu right now". */
  emptyText: string;
  imageVariant: ComponentVariantName;
  /** The category bar's names for a screen reader. */
  categoryBarLabels: { categories: string; previous: string; next: string };
  /** Edit mode's: what follows the categories — "+ Category". */
  after?: ReactNode;
};

const dishListVariants: Record<
  ComponentVariantName,
  ComponentType<DishListProps>
> = {
  standard: StandardDishList,
};

/**
 * A menu's categories and their dishes, drawn by the restaurant's chosen variant
 * (SPEC-0002, FR29). Its covers and category bar reach the screen's edges through the
 * page's side padding, so the page gives it exactly 16 px (`px-4`) on each side.
 */
export function DishList({
  variant,
  ...props
}: DishListProps & { variant: ComponentVariantName }) {
  const Variant = dishListVariants[variant];
  return <Variant {...props} />;
}
