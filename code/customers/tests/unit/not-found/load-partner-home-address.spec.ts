import { loadPartnerHomeAddress } from '@/not-found/load-partner-home-address';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';

const partner = {
  name: 'MenuLabs',
  homeUrl: 'http://menulabs.localhost:4200/',
  signUpUrl: 'http://menulabs.localhost:4200/#signup',
  signInUrl: 'http://menulabs.localhost:4200/#signin',
};

describe('loadPartnerHomeAddress', () => {
  // AC7 — the 404 page links to the partner's page
  it("gives the partner's page from the page links", async () => {
    const { apiClient, pages } = fakeApiClient();
    pages.getLinks.mockResolvedValue(succeeded({ partner }));

    await expect(loadPartnerHomeAddress(apiClient)).resolves.toBe(
      'http://menulabs.localhost:4200/',
    );
  });

  it.each([
    ['the API answers 404', failed(404)],
    ['nothing answers', { outcome: 'networkFailure' as const }],
  ])(
    'gives nothing when %s, so the 404 page still shows',
    async (_case, answer) => {
      const { apiClient, pages } = fakeApiClient();
      pages.getLinks.mockResolvedValue(answer);

      await expect(loadPartnerHomeAddress(apiClient)).resolves.toBeNull();
    },
  );
});
