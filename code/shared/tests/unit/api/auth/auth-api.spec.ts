import { authApi } from '../../../../src/api/auth/auth-api.js';

describe('the auth endpoints', () => {
  const send = vi.fn();
  const auth = authApi(send);

  afterEach(() => {
    send.mockReset();
  });

  it.each([
    [
      'signUp',
      () =>
        auth.signUp({
          restaurantName: 'Burger House',
          email: 'owner@burger.am',
          password: 'a-long-password',
          passwordConfirmation: 'a-long-password',
        }),
      [
        'POST',
        '/auth/sign-up',
        {
          restaurantName: 'Burger House',
          email: 'owner@burger.am',
          password: 'a-long-password',
          passwordConfirmation: 'a-long-password',
        },
      ],
    ],
    [
      'signIn',
      () =>
        auth.signIn({
          email: 'owner@demo.localhost',
          password: 'demo-owner-password',
          restaurant: 'demo.menulabs.localhost',
        }),
      [
        'POST',
        '/auth/sign-in',
        {
          email: 'owner@demo.localhost',
          password: 'demo-owner-password',
          restaurant: 'demo.menulabs.localhost',
        },
      ],
    ],
    [
      'exchange',
      () => auth.exchange({ code: 'one-time' }),
      ['POST', '/auth/exchange', { code: 'one-time' }],
    ],
    ['getSession', () => auth.getSession(), ['GET', '/auth/session']],
    ['signOut', () => auth.signOut(), ['POST', '/auth/sign-out']],
    [
      'getSignInAddress',
      () => auth.getSignInAddress(),
      ['GET', '/auth/sign-in-address'],
    ],
  ])('%s calls its endpoint', async (_name, call, expectedArguments) => {
    await call();

    expect(send).toHaveBeenCalledWith(...expectedArguments);
  });
});
