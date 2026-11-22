import { screen, within } from '@testing-library/react';
import { MarketingSection } from '@/landings/menulabs/marketing-section';
import { renderWithTexts } from '../../../support/render-with-texts';

describe('MarketingSection', () => {
  // AC1 — the featured AI waiter and the four tools, each with what it brings
  it('shows the AI waiter that sells better and four tools, each with its outcome', () => {
    renderWithTexts(<MarketingSection />, 'en');

    const section = screen.getByRole('region', {
      name: 'Marketing that runs itself',
    });
    expect(
      within(section)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      'An AI waiter that sells better',
      'Guests advertise your restaurant themselves',
      'Bonuses and discounts that AI comes up with',
      'Your own guest base',
      'Guests always in touch',
    ]);
    expect(section).toHaveTextContent('↑ Average bill');
    expect(section).toHaveTextContent('+ Gata · 900 ֏');
    expect(section).toHaveAttribute('id', 'marketing');
  });

  it('is in Armenian on an Armenian page', () => {
    renderWithTexts(<MarketingSection />, 'hy');

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Մարքեթինգ, որն աշխատում է ինքնուրույն',
      }),
    ).toBeInTheDocument();
  });
});
