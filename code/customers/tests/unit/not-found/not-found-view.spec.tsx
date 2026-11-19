import { screen } from '@testing-library/react';
import { NotFoundView } from '@/not-found/not-found-view';
import { renderWithTexts } from '../../support/render-with-texts';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe('NotFoundView', () => {
  // AC7 — a plain "404" with a link to the partner's page
  it("says 404 and links to the partner's page", () => {
    renderWithTexts(
      <NotFoundView partnerHomeAddress="http://menulabs.localhost:4200/" />,
      'en',
    );

    expect(screen.getByRole('heading', { name: '404' })).toBeInTheDocument();
    expect(
      screen.getByText('This page could not be found'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'To the main site' }),
    ).toHaveAttribute('href', 'http://menulabs.localhost:4200/');
  });

  it('shows no link when the partner’s page is not known', () => {
    renderWithTexts(<NotFoundView partnerHomeAddress={null} />, 'en');

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  // AC6, AC7 — in the page's language, Armenian first, with the switcher
  it.each([
    ['hy', 'Էջը չի գտնվել', 'Լեզու'],
    ['ru', 'Страница не найдена', 'Язык'],
  ] as const)(
    'speaks %s, with the language switcher',
    (language, text, switcher) => {
      renderWithTexts(<NotFoundView partnerHomeAddress={null} />, language);

      expect(screen.getByText(text)).toBeInTheDocument();
      expect(
        screen.getByRole('combobox', { name: switcher }),
      ).toBeInTheDocument();
    },
  );
});
