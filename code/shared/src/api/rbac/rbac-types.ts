// The `rbac` module's endpoints (ADR-0022). The API's DTOs implement these and its
// answers carry them, so a field that drifts fails a build on either side (ADR-0021).

/**
 * `GET /api/rbac/allowed-actions` — the actions this person may perform at the
 * restaurant of the address, named `<controller>.<method>` (`menu.updateDish`). An
 * object, so a field can be added later without breaking it.
 */
export type AllowedActionsData = {
  actions: string[];
};
