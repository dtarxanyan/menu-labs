import type { ApiClient, ApiResult } from '@menu-labs/shared/api';

/**
 * An area with tables is deleted in two calls: its tables go where the person chose, then
 * the area goes (SPEC-0003, FR3; ML-0027, decision 5). The answer of the first that
 * fails, or of the last. If the second fails, the tables have moved already — the page
 * reads the list again and shows them where they are.
 */
export async function moveSpotsAndDeleteArea(
  apiClient: ApiClient,
  areaId: string,
  targetAreaId: string | null,
  keepOwnMenus: boolean,
): Promise<ApiResult<unknown>> {
  const moved = await apiClient.staff.areas.moveSpots(areaId, {
    areaId: targetAreaId,
    keepOwnMenus,
  });
  if (moved.outcome !== 'success') {
    return moved;
  }
  return apiClient.staff.areas.delete(areaId);
}
