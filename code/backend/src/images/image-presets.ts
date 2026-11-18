import type { FileFit } from '../storage/storage-disk';
import type { ImageProportionKind } from '../generated/prisma/client';

/** What an image is of: each kind has its own proportion (ML-0017 planning). */
export type ImageKind = ImageProportionKind;

/** A proportion as two whole numbers: 16 and 10 for 16:10. */
export type Proportion = { width: number; height: number };

/**
 * The proportion of each kind a restaurant starts with, kept in code: a restaurant has a
 * row only for a kind it chose itself (ML-0017 planning). A dish's card is 16:10, a
 * category's cover a wide 21:9 band — the guest's pages as agreed (ML-0018 planning).
 */
export const defaultImageProportions: Record<ImageKind, Proportion> = {
  dish: { width: 16, height: 10 },
  category: { width: 21, height: 9 },
};

/**
 * Every size an image is shown at, in one place (ADR-0024). `inKindProportion`: cut to
 * the proportion of its kind; otherwise the image keeps its own.
 */
export const imagePresets = {
  thumbnail: { width: 160, inKindProportion: true, fit: 'cover' },
  card: { width: 600, inKindProportion: true, fit: 'cover' },
  full: { width: 1600, inKindProportion: false, fit: 'scaleDown' },
} as const satisfies Record<
  string,
  { width: number; inKindProportion: boolean; fit: FileFit }
>;

/** A preset's name. */
export type ImagePresetName = keyof typeof imagePresets;
