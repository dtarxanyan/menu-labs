import type { SendToApi } from '@menu-labs/shared/api/client';
import type { CreatedRecordData } from '@menu-labs/shared/api/menus/categories-types';
import type {
  CreateAreaRequestBody,
  MoveAreaSpotsRequestBody,
  RenameAreaRequestBody,
  SetMenuRequestBody,
} from '@menu-labs/shared/api/spots/spots-types';

/** A restaurant's areas for its signed-in staff (ADR-0028), one function each. */
export function staffAreasApi(send: SendToApi) {
  return {
    create: (requestBody: CreateAreaRequestBody) =>
      send<CreatedRecordData>('POST', '/staff/areas', requestBody),
    rename: (areaId: string, requestBody: RenameAreaRequestBody) =>
      send<undefined>('PUT', `/staff/areas/${areaId}/name`, requestBody),
    setMenu: (areaId: string, requestBody: SetMenuRequestBody) =>
      send<undefined>('PUT', `/staff/areas/${areaId}/menu`, requestBody),
    removeMenu: (areaId: string) =>
      send<undefined>('DELETE', `/staff/areas/${areaId}/menu`),
    moveSpots: (areaId: string, requestBody: MoveAreaSpotsRequestBody) =>
      send<undefined>('POST', `/staff/areas/${areaId}/move-spots`, requestBody),
    delete: (areaId: string) =>
      send<undefined>('DELETE', `/staff/areas/${areaId}`),
  };
}
