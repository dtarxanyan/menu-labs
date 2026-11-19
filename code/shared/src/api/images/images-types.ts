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

/**
 * An image's addresses at each preset (ADR-0024): `thumbnail` and `card` cut to the
 * proportion of its kind — a dish's or a category's, the restaurant's own or the default —
 * and `full` in the image's own proportion, never made larger.
 */
export type ImageAddresses = {
  thumbnail: string;
  card: string;
  full: string;
};

/** A proportion as two whole numbers: 16 and 10 for 16:10. */
export type ImageProportion = { width: number; height: number };

/**
 * The proportion each kind of photo is cut to here — the restaurant's own, else the
 * default — once per answer, so a page shapes every frame before its photo arrives
 * (ML-0018 planning).
 */
export type ImageProportions = {
  dish: ImageProportion;
  category: ImageProportion;
};

/**
 * `PUT /api/staff/dishes/:id/image`, `PUT /api/staff/categories/:id/image` — the image
 * whose file the browser has uploaded; 400 `imageNotUploaded` on `imageId` while it is not.
 */
export type AttachImageRequestBody = {
  imageId: string;
};
