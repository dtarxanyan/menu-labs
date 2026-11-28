import { screen, within } from '@testing-library/react';
import { PricingSection } from '@/landings/menulabs/pricing-section';
import { JoinStateProvider } from '@/landings/menulabs/join-state';
import { renderWithTexts } from '../../../support/render-with-texts';

function renderPricing(language: 'hy' | 'en' | 'ru' = 'en') {
  renderWithTexts(
    <JoinStateProvider>
      <PricingSection />
    </JoinStateProvider>,
    language,
  );
}

describe('PricingSection', () => {
  // AC1 — the platform free for 3 months, then 9 999 ֏ a month; AI from 999 ֏ on its own limit
  it('offers every feature for 0 ֏ and AI from 999 ֏', () => {
    renderPricing();

    const section = screen.getByRole('region', {
      name: '3 months free. Then one simple plan.',
    });
    expect(section).toHaveTextContent('3 months');
    // Not "every feature": AI is paid apart (developer, 2026-11-23).
    expect(section).toHaveTextContent('Platform');
    expect(section).toHaveTextContent('0 ֏then 9 999 ֏ a month');
    expect(section).toHaveTextContent('from999 ֏');
    expect(section).toHaveTextContent('AI on your own limit');
    expect(section).toHaveTextContent('never more than your limit');
    expect(within(section).getAllByRole('listitem')).toHaveLength(8 + 3);
    expect(section).toHaveTextContent('0% commission on orders');
    expect(
      within(section).getByRole('button', { name: 'Start free' }),
    ).toBeInTheDocument();
    // AI is paid from day one, so its card does not say "free".
    expect(
      within(section).getByRole('button', { name: 'Try MenuLabs' }),
    ).toBeInTheDocument();
    expect(section).toHaveAttribute('id', 'prices');
  });

  // The balance and its 80% mark were taken out by the developer (2026-11-23).
  it('shows no AI balance meter', () => {
    renderPricing();

    expect(screen.queryByText('80% used')).not.toBeInTheDocument();
    expect(screen.queryByText('AI balance')).not.toBeInTheDocument();
  });

  it('is in Armenian on an Armenian page', () => {
    renderPricing('hy');

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: '3 ամիս անվճար։ Հետո՝ մեկ պարզ սակագին։',
      }),
    ).toBeInTheDocument();
  });
});
