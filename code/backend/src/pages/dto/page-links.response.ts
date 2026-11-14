import type { PageLinksData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../common/dto/success-response';

/** The addresses of the pages around the address asked from (ADR-0026). */
export class PageLinksResponse extends SuccessResponse<PageLinksData> {}
