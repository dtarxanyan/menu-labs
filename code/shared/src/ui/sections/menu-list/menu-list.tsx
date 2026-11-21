import type { ComponentVariantName } from '@menu-labs/shared/api/menus/component-variants-types';
import type { ComponentType, ReactNode } from 'react';
import { StandardMenuList } from '@menu-labs/shared/ui/sections/menu-list/standard-menu-list';

export type MenuListProps = {
  /** The published menus in their order, each with its address (SPEC-0002, FR13, FR32). */
  menus: { name: string; address: string; badges?: ReactNode }[];
  /** Shown with no menu: "Menu coming soon". */
  emptyText: string;
  /** Edit mode's: what follows the menus — "+ Menu". */
  after?: ReactNode;
};

const menuListVariants: Record<
  ComponentVariantName,
  ComponentType<MenuListProps>
> = {
  standard: StandardMenuList,
};

/** A restaurant's menus, drawn by the restaurant's chosen variant (SPEC-0002, FR29). */
export function MenuList({
  variant,
  ...props
}: MenuListProps & { variant: ComponentVariantName }) {
  const Variant = menuListVariants[variant];
  return <Variant {...props} />;
}
