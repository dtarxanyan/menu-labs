import type { SendToApi } from '@menu-labs/shared/api/client';

/** The restaurant of the address, for its signed-in staff (ADR-0028). */
export function staffRestaurantApi(send: SendToApi) {
  return {
    publish: () => send<undefined>('POST', '/staff/restaurant/publish'),
    unpublish: () => send<undefined>('POST', '/staff/restaurant/unpublish'),
  };
}
