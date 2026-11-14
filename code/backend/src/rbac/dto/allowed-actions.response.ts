import type { AllowedActionsData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../common/dto/success-response';

/** The actions this person may perform at the restaurant of the address (ADR-0022). */
export class AllowedActionsResponse extends SuccessResponse<AllowedActionsData> {}
