import type { ComponentVariantName } from '@menu-labs/shared/api/menus/component-variants-types';
import type { ComponentType } from 'react';
import type { MenuImageSource } from '@menu-labs/shared/ui/sections/image/menu-image';
import { StandardDish } from '@menu-labs/shared/ui/sections/dish/standard-dish';

/** How the guest chose to see the dishes: large photos, or a list (ML-0018 planning). */
export type DishView = 'photos' | 'list';

export type DishProps = {
  view: DishView;
  name: string;
  description: string | null;
  /** Formatted by the app: "2 500 ֏". */
  price: string;
  /** At the size the view needs — a card for photos, a thumbnail for the list. */
  image: MenuImageSource | null;
  imageVariant: ComponentVariantName;
};

const dishVariants: Record<ComponentVariantName, ComponentType<DishProps>> = {
  standard: StandardDish,
};

/** A dish of the guest's pages, drawn by the restaurant's chosen variant (SPEC-0002, FR29). */
export function Dish({
  variant,
  ...props
}: DishProps & { variant: ComponentVariantName }) {
  const Variant = dishVariants[variant];
  return <Variant {...props} />;
}
