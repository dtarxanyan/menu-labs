import type { SendToApi } from '@menu-labs/shared/api/client';
import type {
  CreateSpotsRequestBody,
  CreatedSpotsData,
  MoveSpotRequestBody,
  SetMenuRequestBody,
  StaffSpotCardsData,
  StaffSpotsData,
} from '@menu-labs/shared/api/spots/spots-types';

/** A restaurant's tables for its signed-in staff (ADR-0028), one function each. */
export function staffSpotsApi(send: SendToApi) {
  return {
    list: () => send<StaffSpotsData>('GET', '/staff/spots'),
    cards: () => send<StaffSpotCardsData>('GET', '/staff/spots/cards'),
    create: (requestBody: CreateSpotsRequestBody) =>
      send<CreatedSpotsData>('POST', '/staff/spots', requestBody),
    setMenu: (spotId: string, requestBody: SetMenuRequestBody) =>
      send<undefined>('PUT', `/staff/spots/${spotId}/menu`, requestBody),
    removeMenu: (spotId: string) =>
      send<undefined>('DELETE', `/staff/spots/${spotId}/menu`),
    move: (spotId: string, requestBody: MoveSpotRequestBody) =>
      send<undefined>('PUT', `/staff/spots/${spotId}/area`, requestBody),
    delete: (spotId: string) =>
      send<undefined>('DELETE', `/staff/spots/${spotId}`),
  };
}
