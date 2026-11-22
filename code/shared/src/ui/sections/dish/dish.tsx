import type { ComponentVariantName } from '@menu-labs/shared/api/menus/component-variants-types';
import type { ComponentType, ReactNode } from 'react';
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
  /** Edit mode's: the item's tools, the veil over its photo, its marks — none for a guest. */
  tools?: ReactNode;
  veil?: ReactNode;
  badges?: ReactNode;
  /** Edit mode's: what stands where a dish with no photo has none, to carry its veil. */
  photoPlaceholder?: ReactNode;
  /** Edit mode's, in the list view: the grip a row is dragged by, in front (ML-0020). */
  handle?: ReactNode;
  /** Edit mode's, in the photo view: what closes the card — its place in order (ML-0020). */
  after?: ReactNode;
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
