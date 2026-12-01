/**
 * Every `message` the API answers an error with (api-contracts.md). The API's errors take
 * only these, and the frontends hold a text for the ones a person sees, so a code cannot
 * be renamed on one side alone (ADR-0021).
 */
export type ApiErrorCode =
  | 'emailAlreadyRegistered'
  | 'restaurantAddressTaken'
  | 'menuAddressTaken'
  | 'areaNameTaken'
  | 'areaHasSpots'
  | 'spotNumbersTaken'
  | 'imageServiceUnavailable'
  | 'wrongEmailOrPassword'
  | 'tooManyAttempts'
  | 'invalidCode'
  | 'validationFailed'
  | 'badRequest'
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'payloadTooLarge'
  | 'tooManyRequests'
  | 'internalError';

/**
 * Each failing field and its codes. A string, not a list of codes: a validation
 * constraint with no code of ours keeps its own name (nest-dev.md, Error Handling).
 */
export type FieldErrors = Record<string, string[]>;

/** The body of every error the API answers with. */
export type ApiErrorBody = {
  statusCode: number;
  message?: ApiErrorCode;
  fields?: FieldErrors;
};
