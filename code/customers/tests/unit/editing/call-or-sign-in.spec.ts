import { callOrSignIn } from '@/editing/call-or-sign-in';
import { goToAddress } from '@/editing/go-to-address';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';

vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));

const signInUrl =
  'http://menulabs.localhost:3000/api/auth/sso?restaurant=demo.menulabs.localhost';

describe('callOrSignIn', () => {
  afterEach(() => {
    vi.mocked(goToAddress).mockReset();
  });

  // AC7 — the sign-in ended: to the partner's SSO endpoint, carrying the restaurant
  it('sends the person to sign in when the API answers 401', async () => {
    const fake = fakeApiClient();
    fake.pages.getLinks.mockResolvedValue(
      succeeded({
        partner: { name: '', homeUrl: '', signUpUrl: '', signInUrl: '' },
        restaurant: { homeUrl: '', adminUrl: '', signInUrl },
      }),
    );
    const call = vi.fn().mockResolvedValue(failed(401));

    const result = await callOrSignIn(fake.apiClient, call);

    expect(result).toEqual(failed(401));
    expect(goToAddress).toHaveBeenCalledWith(signInUrl);
  });

  it.each([
    ['a success', succeeded({})],
    ['a 403', failed(403)],
    ['a 404', failed(404)],
  ])('leaves the person where they are after %s', async (_case, answer) => {
    const fake = fakeApiClient();
    const call = vi.fn().mockResolvedValue(answer);

    await expect(callOrSignIn(fake.apiClient, call)).resolves.toEqual(answer);
    expect(goToAddress).not.toHaveBeenCalled();
    expect(fake.pages.getLinks).not.toHaveBeenCalled();
  });
});
