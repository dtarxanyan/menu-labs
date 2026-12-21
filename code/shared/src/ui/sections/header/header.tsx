import type { ComponentVariantName } from '@menu-labs/shared/api/menus/component-variants-types';
import type { ComponentType, ReactNode } from 'react';
import { StandardHeader } from '@menu-labs/shared/ui/sections/header/standard-header';

export type HeaderProps = {
  restaurantName: string;
  /** Given, the name links to the restaurant's home page — a page of its own (react-dev.md, Routing). */
  restaurantHomeAddress?: string;
  /**
   * Small, under the restaurant's name: the guest's table (ML-0031). It may come after the
   * page is drawn, so a variant gives it room that is there without it.
   */
  currentTable?: ReactNode;
  /** The page's own title: the menu's name, or the restaurant's on its home page. */
  title?: string;
  /** The app's language switcher: choosing a language is the app's to do. */
  languageSwitcher: ReactNode;
  /** Beside the switcher: "Edit", for a person who may (ML-0019). */
  actions?: ReactNode;
  /** Beside the title: the tool that edits what it names, in edit mode (ML-0019). */
  titleTools?: ReactNode;
};

const headerVariants: Record<
  ComponentVariantName,
  ComponentType<HeaderProps>
> = {
  standard: StandardHeader,
};

/** The top of a guest's page, drawn by the restaurant's chosen variant (SPEC-0002, FR29). */
export function Header({
  variant,
  ...props
}: HeaderProps & { variant: ComponentVariantName }) {
  const Variant = headerVariants[variant];
  return <Variant {...props} />;
}
