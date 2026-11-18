import type { ComponentVariantName } from '@menu-labs/shared/api/menus/component-variants-types';
import type { ComponentType } from 'react';
import { StandardMenuImage } from '@menu-labs/shared/ui/sections/image/standard-menu-image';

/** A photo at one of its sizes: its address, and the size it was cut to. */
export type MenuImageSource = {
  address: string;
  width: number;
  height: number;
};

export type MenuImageProps = MenuImageSource & {
  /** What it shows, for a screen reader; empty for a photo beside its own name. */
  alt: string;
  /** Drifts and breathes inside its frame (ML-0018 planning). */
  moving: boolean;
};

const menuImageVariants: Record<
  ComponentVariantName,
  ComponentType<MenuImageProps>
> = {
  standard: StandardMenuImage,
};

/** A photo of the guest's pages, drawn by the restaurant's chosen variant (SPEC-0002, FR29). */
export function MenuImage({
  variant,
  ...props
}: MenuImageProps & { variant: ComponentVariantName }) {
  const Variant = menuImageVariants[variant];
  return <Variant {...props} />;
}
