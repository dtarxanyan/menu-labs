import type { ImageProportion } from '@menu-labs/shared/api';

// The presets' widths (ADR-0024): the frame's height follows the kind's proportion.
export const cardWidth = 600;
export const thumbnailWidth = 160;

/** A frame's size at `width`, in a kind's proportion. */
export function sizeAt(width: number, proportion: ImageProportion) {
  return {
    width,
    height: Math.round((width * proportion.height) / proportion.width),
  };
}
