import type { SendToApi } from '@menu-labs/shared/api/client';
import type { CreatedImageData } from '@menu-labs/shared/api/images/images-types';

/** A restaurant's images for its signed-in staff (ADR-0028), one function each. */
export function staffImagesApi(send: SendToApi) {
  return {
    create: () => send<CreatedImageData>('POST', '/staff/images'),
  };
}
