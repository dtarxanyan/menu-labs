import {
  apiAddressFromTemplate,
  createApiClient,
} from '../../../src/api/index.js';

const browserOptions = {
  apiAddress: 'http://menulabs.localhost:3000/api',
  requestHostHeader: 'x-request-host',
  requestHost: 'menulabs.localhost',
  sendCookies: true,
};

function jsonAnswer(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('apiAddressFromTemplate', () => {
  it('puts the page host into the local template', () => {
    expect(
      apiAddressFromTemplate(
        'http://{pageHost}:3000/api',
        'demo.menulabs.localhost',
      ),
    ).toBe('http://demo.menulabs.localhost:3000/api');
  });

  it('puts the page host into the template used on AWS', () => {
    expect(
      apiAddressFromTemplate('https://{pageHost}/api', 'menulabs.com'),
    ).toBe('https://menulabs.com/api');
  });
});

describe('the API client', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('posts JSON to the API, naming the address and carrying cookies', async () => {
    fetchMock.mockResolvedValue(
      jsonAnswer(201, { data: { redirectUrl: 'x' } }),
    );

    await createApiClient(browserOptions).auth.signIn({
      email: 'owner@demo.localhost',
      password: 'demo-owner-password',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://menulabs.localhost:3000/api/auth/sign-in',
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-request-host': 'menulabs.localhost',
        },
        credentials: 'include',
        body: JSON.stringify({
          email: 'owner@demo.localhost',
          password: 'demo-owner-password',
        }),
      },
    );
  });

  it('sends a GET with no body and no content type', async () => {
    fetchMock.mockResolvedValue(
      jsonAnswer(200, {
        data: { email: 'a@b.am', restaurant: { name: 'Demo' } },
      }),
    );

    await createApiClient(browserOptions).auth.getSession();

    expect(fetchMock).toHaveBeenCalledWith(
      'http://menulabs.localhost:3000/api/auth/session',
      {
        method: 'GET',
        headers: { 'x-request-host': 'menulabs.localhost' },
        credentials: 'include',
        body: undefined,
      },
    );
  });

  it('asks for the page’s language with Accept-Language, when the app gives one', async () => {
    fetchMock.mockResolvedValue(
      jsonAnswer(200, { data: { restaurant: { name: 'Demo' }, menus: [] } }),
    );

    await createApiClient({
      ...browserOptions,
      requestHost: 'demo.menulabs.localhost',
      language: 'ru',
    }).public.menus.list();

    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      'x-request-host': 'demo.menulabs.localhost',
      'accept-language': 'ru',
    });
  });

  // ML-0024 AC4
  it('groups the menus by audience, with no group of the old paths left', () => {
    const api = createApiClient(browserOptions);

    expect(Object.keys(api).sort()).toEqual([
      'auth',
      'pages',
      'public',
      'rbac',
      'staff',
    ]);
    expect(Object.keys(api.public)).toEqual(['menus', 'spots']);
    expect(Object.keys(api.staff).sort()).toEqual([
      'areas',
      'categories',
      'categoryDishes',
      'dishes',
      'images',
      'menuCategories',
      'menus',
      'restaurant',
      'spots',
    ]);
  });

  it('sends the moves of tables and areas to their paths, with their bodies (ML-0027)', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const { spots, areas } = createApiClient(browserOptions).staff;

    await spots.move('spot-id', { areaId: null, keepOwnMenu: true });
    await areas.moveSpots('area-id', {
      areaId: 'other-id',
      keepOwnMenus: false,
    });

    expect(
      fetchMock.mock.calls.map((call) => [
        String(call[0]),
        call[1].method,
        call[1].body,
      ]),
    ).toEqual([
      [
        expect.stringMatching(/\/staff\/spots\/spot-id\/area$/),
        'PUT',
        JSON.stringify({ areaId: null, keepOwnMenu: true }),
      ],
      [
        expect.stringMatching(/\/staff\/areas\/area-id\/move-spots$/),
        'POST',
        JSON.stringify({ areaId: 'other-id', keepOwnMenus: false }),
      ],
    ]);
  });

  it('sends a PUT and a DELETE as the API expects them', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const menus = createApiClient(browserOptions).staff.menus;

    await expect(menus.move('menu-id', { sortOrder: 2 })).resolves.toEqual({
      outcome: 'success',
      data: undefined,
    });
    await menus.delete('menu-id');

    expect(fetchMock.mock.calls.map((call) => call[1].method)).toEqual([
      'PUT',
      'DELETE',
    ]);
  });

  it('sends no cookies when the app does not ask for them, as a server render', async () => {
    fetchMock.mockResolvedValue(jsonAnswer(200, { data: {} }));

    await createApiClient({
      ...browserOptions,
      sendCookies: false,
    }).auth.getSession();

    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'omit' });
  });

  it('gives back the data of a success', async () => {
    const partnerLinks = {
      homeUrl: 'http://menulabs.localhost:4200/',
      signUpUrl: 'http://menulabs.localhost:4200/signup',
      signInUrl: 'http://menulabs.localhost:4200/login',
    };
    fetchMock.mockResolvedValue(
      jsonAnswer(200, { data: { partner: partnerLinks } }),
    );

    await expect(
      createApiClient(browserOptions).pages.getLinks(),
    ).resolves.toEqual({
      outcome: 'success',
      data: { partner: partnerLinks },
    });
  });

  it('takes a 204 as a success with no data', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(
      createApiClient(browserOptions).auth.signOut(),
    ).resolves.toEqual({
      outcome: 'success',
      data: undefined,
    });
  });

  it("gives back the API's error code and failing fields", async () => {
    fetchMock.mockResolvedValue(
      jsonAnswer(400, {
        statusCode: 400,
        message: 'validationFailed',
        fields: { email: ['invalidEmail'] },
      }),
    );

    await expect(
      createApiClient(browserOptions).auth.signUp({
        restaurantName: 'Burger House',
        email: 'not-an-email',
        password: 'a-long-password',
        passwordConfirmation: 'a-long-password',
      }),
    ).resolves.toEqual({
      outcome: 'error',
      statusCode: 400,
      message: 'validationFailed',
      fields: { email: ['invalidEmail'] },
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
      createApiClient(browserOptions).auth.getSession(),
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
      createApiClient(browserOptions).auth.getSession(),
    ).resolves.toEqual({
      outcome: 'networkFailure',
    });
  });
});
