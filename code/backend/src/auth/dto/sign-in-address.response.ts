import type { SignInAddressData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../common/dto/success-response';

/** Where a restaurant's admin sends a person who is not signed in (SPEC-0001, FR15). */
export class SignInAddressResponse extends SuccessResponse<SignInAddressData> {}
