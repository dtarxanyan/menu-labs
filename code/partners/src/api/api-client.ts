import { pageHostPlaceholder, type BrowserSettings } from '@/settings/settings';

/** Each failing field and its codes, as the API names them (api-contracts.md). */
export type FieldErrors = Record<string, string[]>;

/** What a call came back with — the two shapes the API answers in, or no answer at all. */
export type ApiResult<ResponseData> =
  | { outcome: 'success'; data: ResponseData }
  | {
      outcome: 'error';
      statusCode: number;
      message?: string;
      fields?: FieldErrors;
    }
  | { outcome: 'networkFailure' };

/** The API's address for a page open on this host (SPEC-0001, FR20). */
export function apiAddress(template: string, pageHost: string): string {
  return template.replaceAll(pageHostPlaceholder, pageHost);
}

/**
 * Every call the pages make goes through here, so each one names the page's address
 * and sends and accepts cookies — the API sets `ssoToken`, cross-origin locally
 * (ADR-0016, SPEC-0001 FR20, FR21).
 */
export async function postToApi<ResponseData>(
  settings: BrowserSettings,
  path: string,
  requestBody: unknown,
): Promise<ApiResult<ResponseData>> {
  const pageHost = window.location.hostname;
  let response: Response;
  try {
    response = await fetch(
      `${apiAddress(settings.apiAddressTemplate, pageHost)}${path}`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [settings.requestHostHeader]: pageHost,
        },
        credentials: 'include',
        body: JSON.stringify(requestBody),
      },
    );
  } catch {
    return { outcome: 'networkFailure' };
  }

  const responseBody = await readJson(response);
  if (response.ok && isSuccessBody<ResponseData>(responseBody)) {
    return { outcome: 'success', data: responseBody.data };
  }
  // Anything else — the API's error body, or no body we can read, such as a proxy's page
  // — is an error; a missing code is shown as "Something went wrong".
  const errorBody = isObject(responseBody) ? responseBody : {};
  return {
    outcome: 'error',
    statusCode: response.status,
    message:
      typeof errorBody.message === 'string' ? errorBody.message : undefined,
    fields: isObject(errorBody.fields)
      ? (errorBody.fields as FieldErrors)
      : undefined,
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSuccessBody<ResponseData>(
  body: unknown,
): body is { data: ResponseData } {
  return isObject(body) && 'data' in body;
}
