import type { RedirectData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../common/dto/success-response';

/** Where the new Owner goes next: their restaurant's admin, carrying a one-time code. */
export class SignUpResponse extends SuccessResponse<RedirectData> {}
