import { screen } from '@testing-library/react';
import PartnerPage, { generateMetadata } from '@/app/page';
import { createFakeApiClient } from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';

const fake = vi.hoisted(() => ({ client: null as unknown }));

vi.mock('@/api/server-api-client', () => ({
  serverApiClient: async () => fake.client,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("the partner's page", () => {
  beforeEach(() => {
    const client = createFakeApiClient();
    client.pages.getLinks.mockResolvedValue({
      outcome: 'success',
      data: {
        partner: {
          name: 'MenuLabs',
          homeUrl: 'http://menulabs.localhost:4200/',
          signUpUrl: 'http://menulabs.localhost:4200/#signup',
          signInUrl: 'http://menulabs.localhost:4200/#signin',
        },
      },
    });
    fake.client = client;
  });

  // AC1 — the tab's title is the partner's name from the API
  it("names the tab after the partner's name", async () => {
    await expect(generateMetadata()).resolves.toEqual({ title: 'MenuLabs' });
  });

  // AC1 — the variant `menulabs`, its footer naming the partner
  it('draws the MenuLabs landing page with the name in its footer', async () => {
    renderWithTexts(
      await PartnerPage({ searchParams: Promise.resolve({}) }),
      'hy',
    );

    expect(screen.getByRole('contentinfo')).toHaveTextContent('© MenuLabs');
  });
});
