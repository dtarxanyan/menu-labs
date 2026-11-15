import type { SendToApi } from '@menu-labs/shared/api/client';

/** The `restaurant` module's endpoints — the restaurant of the address (SPEC-0002). */
export function restaurantApi(send: SendToApi) {
  return {
    publish: () => send<undefined>('POST', '/restaurant/publish'),
    unpublish: () => send<undefined>('POST', '/restaurant/unpublish'),
  };
}
