// @vitest-environment-options {"url": "http://menulabs.localhost:4200/signup"}
import { apiAddress, postToApi } from '@/api/api-client';

const localSettings = {
  apiAddressTemplate: 'http://{pageHost}:3000/api',
  requestHostHeader: 'x-request-host',
};

function answer(
  status: number,
  body?: unknown,
  contentType = 'application/json',
) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': contentType },
  });
}

describe('apiAddress', () => {
  // AC5 — the address is built from the setting
  it('puts the page host into the local template', () => {
    expect(apiAddress('http://{pageHost}:3000/api', 'menulabs.localhost')).toBe(
      'http://menulabs.localhost:3000/api',
    );
  });

  // AC5
  it('puts the page host into the template used on AWS', () => {
    expect(apiAddress('https://{pageHost}/api', 'menulabs.com')).toBe(
      'https://menulabs.com/api',
    );
  });
});

describe('postToApi', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  // AC5 and AC8 — the page's domain in the header, the address from the setting,
  // cookies sent and accepted
  it('posts JSON to the API on the page host, naming the page and carrying cookies', async () => {
    fetchMock.mockResolvedValue(answer(201, { data: { redirectUrl: 'x' } }));

    await postToApi(localSettings, '/auth/sign-up', { email: 'a@b.am' });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://menulabs.localhost:3000/api/auth/sign-up',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-request-host': 'menulabs.localhost',
        },
        credentials: 'include',
        body: JSON.stringify({ email: 'a@b.am' }),
      },
    );
  });

  it('gives back the data of a success', async () => {
    fetchMock.mockResolvedValue(
      answer(200, {
        data: {
          redirectUrl: 'http://demo.menulabs.localhost:4400/admin?code=c',
        },
      }),
    );

    await expect(
      postToApi(localSettings, '/auth/sign-in', {}),
    ).resolves.toEqual({
      outcome: 'success',
      data: { redirectUrl: 'http://demo.menulabs.localhost:4400/admin?code=c' },
    });
  });

  it("gives back the API's error code and failing fields", async () => {
    fetchMock.mockResolvedValue(
      answer(400, {
        statusCode: 400,
        message: 'validationFailed',
        fields: { email: ['invalidEmail'], password: ['tooShort'] },
      }),
    );

    await expect(
      postToApi(localSettings, '/auth/sign-up', {}),
    ).resolves.toEqual({
      outcome: 'error',
      statusCode: 400,
      message: 'validationFailed',
      fields: { email: ['invalidEmail'], password: ['tooShort'] },
    });
  });

  it('gives back an error with no code when the answer is not the API’s', async () => {
    fetchMock.mockResolvedValue(
      new Response('<html>Bad gateway</html>', {
        status: 502,
        headers: { 'content-type': 'text/html' },
      }),
    );

    await expect(
      postToApi(localSettings, '/auth/sign-up', {}),
    ).resolves.toEqual({
      outcome: 'error',
      statusCode: 502,
      message: undefined,
      fields: undefined,
    });
  });

  it('says the network failed when no answer comes', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(
      postToApi(localSettings, '/auth/sign-up', {}),
    ).resolves.toEqual({
      outcome: 'networkFailure',
    });
  });
});
