import type { SendToApi } from '@menu-labs/shared/api/client';
import type { PageLinksData } from '@menu-labs/shared/api/pages/pages-types';

/** The `pages` module's endpoints (ADR-0026), one function each. */
export function pagesApi(send: SendToApi) {
  return {
    getLinks: () => send<PageLinksData>('GET', '/pages/links'),
  };
}
