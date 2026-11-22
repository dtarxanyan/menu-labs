import { screen, within } from '@testing-library/react';
import { StaffSection } from '@/landings/menulabs/staff-section';
import { renderWithTexts } from '../../../support/render-with-texts';

describe('StaffSection', () => {
  // AC1 — the live scene and the four features under it
  it('shows the kitchen screen, the waiter’s phone and four features', () => {
    renderWithTexts(<StaffSection />, 'en');

    const section = screen.getByRole('region', {
      name: 'Kitchen and floor run like clockwork',
    });
    expect(
      within(section).getByRole('img', { name: 'Example: the kitchen screen' }),
    ).toBeInTheDocument();
    expect(
      within(section).getByRole('img', { name: "Example: a waiter's phone" }),
    ).toBeInTheDocument();
    expect(
      within(section)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      'The kitchen sees everything at once',
      'No table forgotten',
      'Run out? Guests no longer see it',
      'Each to their own',
    ]);
    expect(section).toHaveAttribute('id', 'staff');
  });
});
