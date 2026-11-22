import { screen, within } from '@testing-library/react';
import { MenulabsLanding } from '@/landings/menulabs/menulabs-landing';
import { renderWithTexts } from '../../../support/render-with-texts';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe('MenulabsLanding', () => {
  // AC1 — the partner's name from the API, in the footer
  it("shows the partner's name in the footer", () => {
    renderWithTexts(<MenulabsLanding partnerName="MenuLabs" />, 'en');

    expect(screen.getByRole('contentinfo')).toHaveTextContent('© MenuLabs');
  });

  it('shows whatever name the partner has', () => {
    renderWithTexts(<MenulabsLanding partnerName="Test Partner" />, 'en');

    expect(screen.getByRole('contentinfo')).toHaveTextContent('© Test Partner');
  });

  // AC1 — the header links to the sections, in the page's order
  it('links the header to the sections', () => {
    renderWithTexts(<MenulabsLanding partnerName="MenuLabs" />, 'en');

    const sections = screen.getByRole('navigation', { name: 'Sections' });
    expect(
      within(sections)
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['AI', '#ai'],
      ['Marketing', '#marketing'],
      ['Staff', '#staff'],
      ['QR and NFC', '#qr'],
      ['Prices', '#prices'],
    ]);
  });

  // AC1 — Armenian first; the flag alone, the language named for a screen reader
  it('is in Armenian, with the language shown by its flag', () => {
    renderWithTexts(<MenulabsLanding partnerName="MenuLabs" />, 'hy');

    expect(
      screen.getByRole('combobox', { name: 'Լեզու: Հայերեն' }),
    ).not.toHaveTextContent('Հայերեն');
    expect(screen.getByRole('button', { name: 'Մուտք' })).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Բաժիններ' }),
    ).toHaveTextContent('Մարքեթինգ');
  });

  it.each([
    ['ru', 'Войти', 'Цены'],
    ['en', 'Sign in', 'Prices'],
  ] as const)('is whole in %s', (language, signIn, prices) => {
    renderWithTexts(<MenulabsLanding partnerName="MenuLabs" />, language);

    expect(screen.getByRole('button', { name: signIn })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: prices })).toBeInTheDocument();
  });
});
