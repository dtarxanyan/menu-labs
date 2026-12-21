import { apiAddressFromTemplate } from '@menu-labs/shared/api';

/** The query parameter a table's QR code carries: `/?table=<code>` (SPEC-0003, FR13). */
export const tableParameter = 'table';

/**
 * Where a scan goes on to: the API at the host the guest opened, so the cookie it sets is
 * the browser's own (ML-0028). The host's port is this app's, not the API's: the template
 * has that.
 */
export function scanAddress({
  apiAddressTemplate,
  host,
  code,
}: {
  apiAddressTemplate: string;
  /** The request's `Host`, with its port when it has one. */
  host: string;
  code: string;
}): string {
  const apiAddress = apiAddressFromTemplate(
    apiAddressTemplate,
    host.split(':')[0],
  );
  const address = new URL(`${apiAddress}/public/spots/scan`);
  address.searchParams.set(tableParameter, code);
  return address.toString();
}
