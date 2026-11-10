import type { RedirectData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../common/dto/success-response';

/** Where the person goes next: a restaurant's admin, carrying a one-time code. */
export class SignInResponse extends SuccessResponse<RedirectData> {}
