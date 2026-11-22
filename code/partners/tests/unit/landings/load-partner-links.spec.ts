import { loadPartnerLinks } from '@/landings/load-partner-links';
import { createFakeApiClient } from '../../support/fake-api-client';

const partner = {
  name: 'MenuLabs',
  homeUrl: 'http://menulabs.localhost:4200/',
  signUpUrl: 'http://menulabs.localhost:4200/#signup',
  signInUrl: 'http://menulabs.localhost:4200/#signin',
};

describe('loadPartnerLinks', () => {
  // AC1 — the partner's name comes from the API
  it("gives the partner's name and pages from the page links", async () => {
    const fake = createFakeApiClient();
    fake.pages.getLinks.mockResolvedValue({
      outcome: 'success',
      data: { partner },
    });

    await expect(loadPartnerLinks(fake as never)).resolves.toEqual(partner);
  });

  it.each([
    [
      'the API answers 404',
      { outcome: 'error' as const, statusCode: 404 },
      "The partner's page links could not be read: 404",
    ],
    [
      'nothing answers',
      { outcome: 'networkFailure' as const },
      "The partner's page links could not be read: no answer",
    ],
  ])('fails when %s, for the error page', async (_case, answer, message) => {
    const fake = createFakeApiClient();
    fake.pages.getLinks.mockResolvedValue(answer);

    await expect(loadPartnerLinks(fake as never)).rejects.toThrow(message);
  });
});
