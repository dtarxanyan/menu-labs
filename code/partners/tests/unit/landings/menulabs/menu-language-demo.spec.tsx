import { screen, within } from '@testing-library/react';
import { MenuLanguageDemo } from '@/landings/menulabs/menu-language-demo';
import { advanceDemo as wait } from '../../../support/advance-demo';
import { renderWithTexts } from '../../../support/render-with-texts';

describe('MenuLanguageDemo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC1 — the first screen's demo: Armenian → the sheet → French → the order
  it('turns an Armenian menu French through a searched language sheet, then orders', async () => {
    renderWithTexts(<MenuLanguageDemo />, 'en');
    const demo = screen.getByRole('img', {
      name: 'Example: a menu in Armenian switches to French, and the kitchen gets the order in English',
    });
    expect(demo).toHaveTextContent('Խորոված');
    expect(demo).toHaveTextContent('Order No. 214');
    expect(screen.queryByTestId('language-sheet')).not.toBeInTheDocument();

    await wait(3300);
    const sheet = screen.getByTestId('language-sheet');
    expect(within(sheet).getByText('Deutsch')).toBeInTheDocument();

    await wait(1100);
    expect(screen.getByTestId('language-search')).toHaveTextContent(/^f$/);
    await wait(1000);
    expect(screen.getByTestId('language-search')).toHaveTextContent('fra');
    await wait(500);
    expect(within(sheet).queryByText('Deutsch')).not.toBeInTheDocument();
    expect(within(sheet).getByText('Français')).toBeInTheDocument();

    await wait(1800);
    expect(screen.queryByTestId('language-sheet')).not.toBeInTheDocument();
    expect(demo).toHaveTextContent('Khorovats');
    expect(demo).toHaveTextContent('Commander');
    expect(demo).not.toHaveTextContent('Խորոված');

    await wait(3100);
    expect(screen.getByTestId('kitchen-ticket')).toHaveTextContent(
      'Order No. 215',
    );
    expect(demo).toHaveTextContent(
      'The guest read the menu in French, the kitchen sees it in English',
    );
  });

  it('starts again in Armenian, and the next round makes the next order', async () => {
    renderWithTexts(<MenuLanguageDemo />, 'en');

    await wait(18000);
    expect(screen.getByRole('img')).toHaveTextContent('Խորոված');
    await wait(10500);
    expect(screen.getByTestId('kitchen-ticket')).toHaveTextContent(
      'Order No. 216',
    );
  });

  it.each([
    ['hy', '+ ևս 100+ լեզու', 'ԽՈՀԱՆՈՑ', '1× Խորոված'],
    ['ru', '+ ещё 100+ языков', 'КУХНЯ', '1× Хоровац'],
  ] as const)(
    'speaks the page’s language around the demo, the kitchen’s ticket too (%s)',
    async (language, moreLanguages, position, firstLine) => {
      renderWithTexts(<MenuLanguageDemo />, language);

      // The kitchen reads its own language (developer, 2026-11-22).
      expect(screen.getByTestId('kitchen-ticket')).toHaveTextContent(position);
      expect(screen.getByTestId('kitchen-ticket')).toHaveTextContent(firstLine);
      await wait(3300);
      expect(screen.getByTestId('language-sheet')).toHaveTextContent(
        moreLanguages,
      );
    },
  );
});
