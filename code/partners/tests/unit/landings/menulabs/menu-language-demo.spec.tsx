import { act, screen, within } from '@testing-library/react';
import { MenuLanguageDemo } from '@/landings/menulabs/menu-language-demo';
import { renderWithTexts } from '../../../support/render-with-texts';

/**
 * Moves the demo's clock on, a tenth of a second at a time: React draws a step only when
 * `act` ends, and only then does the demo set the timer for the next one.
 */
async function wait(milliseconds: number) {
  for (let passed = 0; passed < milliseconds; passed += 100) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(Math.min(100, milliseconds - passed));
    });
  }
}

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
      name: 'Example: a menu in Armenian switches to French, and the kitchen gets the order in Russian',
    });
    expect(demo).toHaveTextContent('Խորոված');
    expect(demo).toHaveTextContent('Заказ №214');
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
      'Заказ №215',
    );
    expect(demo).toHaveTextContent(
      'The guest read the menu in French, the kitchen sees it in Russian',
    );
  });

  it('starts again in Armenian, and the next round makes the next order', async () => {
    renderWithTexts(<MenuLanguageDemo />, 'en');

    await wait(18000);
    expect(screen.getByRole('img')).toHaveTextContent('Խորոված');
    await wait(10500);
    expect(screen.getByTestId('kitchen-ticket')).toHaveTextContent(
      'Заказ №216',
    );
  });

  it.each([
    ['hy', '+ ևս 100+ լեզու'],
    ['ru', '+ ещё 100+ языков'],
  ] as const)(
    'speaks the page’s language around the demo (%s)',
    async (language, moreLanguages) => {
      renderWithTexts(<MenuLanguageDemo />, language);

      await wait(3300);
      expect(screen.getByTestId('language-sheet')).toHaveTextContent(
        moreLanguages,
      );
    },
  );
});
