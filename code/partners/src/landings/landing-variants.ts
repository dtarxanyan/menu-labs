import type { ComponentType } from 'react';
import type { LandingProps } from './landing-props';
import { MenulabsLanding } from './menulabs/menulabs-landing';

/** Every variant of the partner's landing page, by name (ADR-0030). */
export const landingVariants = {
  menulabs: MenulabsLanding,
} satisfies Record<string, ComponentType<LandingProps>>;

export type LandingVariantName = keyof typeof landingVariants;

/**
 * The variant every partner's page draws. Which one a partner has is not stored until a
 * second variant or a second partner needs it (ADR-0030).
 */
export const shownLandingVariant: LandingVariantName = 'menulabs';
