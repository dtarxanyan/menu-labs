// The images' endpoints (SPEC-0002, FR12; ADR-0024). The API's DTOs implement these and
// its answers carry them, so a field that drifts fails a build on either side (ADR-0021).

/**
 * `POST /api/staff/images` — a new image waiting for its upload, and the one-time address
 * the browser uploads the file to, valid 5 minutes.
 */
export type CreatedImageData = {
  id: string;
  uploadAddress: string;
};
