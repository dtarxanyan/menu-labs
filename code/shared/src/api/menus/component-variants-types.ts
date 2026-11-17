// The components' variants every page endpoint carries (SPEC-0002, FR29; ADR-0023). The
// API's answers carry them, so a kind that drifts fails a build on either side (ADR-0021).

/** A kind of component the pages are drawn from. */
export type ComponentKind =
  'menuList' | 'header' | 'dishList' | 'dish' | 'image';

/** A way of drawing a kind of component; for now each kind has one. */
export type ComponentVariantName = 'standard';

/** The variant a page draws each kind with — every kind is there. */
export type ComponentVariants = Record<ComponentKind, ComponentVariantName>;
