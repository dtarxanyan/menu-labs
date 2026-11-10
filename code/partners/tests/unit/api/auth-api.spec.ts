import { postToApi } from '@/api/api-client';
import { signIn, signUp } from '@/api/auth-api';

vi.mock('@/api/api-client', () => ({ postToApi: vi.fn() }));

const localSettings = {
  apiAddressTemplate: 'http://{pageHost}:3000/api',
  requestHostHeader: 'x-request-host',
};

describe('the auth endpoints', () => {
  afterEach(() => {
    vi.mocked(postToApi).mockReset();
  });

  it('signs up at /auth/sign-up with the four fields', async () => {
    const request = {
      restaurantName: 'Burger House',
      email: 'owner@burger.am',
      password: 'a-long-password',
      passwordConfirmation: 'a-long-password',
    };

    await signUp(localSettings, request);

    expect(postToApi).toHaveBeenCalledWith(
      localSettings,
      '/auth/sign-up',
      request,
    );
  });

  it('signs in at /auth/sign-in, with the restaurant asking when there is one', async () => {
    const request = {
      email: 'owner@demo.localhost',
      password: 'demo-owner-password',
      restaurant: 'demo.menulabs.localhost',
    };

    await signIn(localSettings, request);

    expect(postToApi).toHaveBeenCalledWith(
      localSettings,
      '/auth/sign-in',
      request,
    );
  });
});
