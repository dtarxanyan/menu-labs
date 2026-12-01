import type { SendToApi } from '@menu-labs/shared/api/client';
import type { CurrentSpotData } from '@menu-labs/shared/api/spots/spots-types';

/**
 * A guest's table, with no sign-in (ADR-0028). The scan itself is a whole-page jump, not
 * a call: the page sends the browser to `/api/public/spots/scan?table=` (ML-0028).
 */
export function publicSpotsApi(send: SendToApi) {
  return {
    current: () => send<CurrentSpotData>('GET', '/public/spots/current'),
  };
}
