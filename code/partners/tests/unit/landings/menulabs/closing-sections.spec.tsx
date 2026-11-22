import { screen, within } from '@testing-library/react';
import { ComparisonSection } from '@/landings/menulabs/comparison-section';
import { QuestionsSection } from '@/landings/menulabs/questions-section';
import { QrSection } from '@/landings/menulabs/qr-section';
import { StartStepsSection } from '@/landings/menulabs/start-steps-section';
import { renderWithTexts } from '../../../support/render-with-texts';

describe('the sections after the staff', () => {
  // AC1 — QR and NFC, at the address the header links to
  it('shows QR and NFC with its three points', () => {
    renderWithTexts(<QrSection />, 'en');

    const section = screen.getByRole('region', {
      name: 'The menu opens in a second',
    });
    expect(section).toHaveAttribute('id', 'qr');
    expect(section).toHaveTextContent('An NFC tag with no battery');
  });

  // AC1 — MenuLabs against usual solutions, eight rows
  it('compares MenuLabs with usual solutions, row by row', () => {
    renderWithTexts(<ComparisonSection />, 'en');

    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(1 + 8);
    expect(rows[8]).toHaveTextContent(/Commission.*0% on every order/);
    expect(rows[8]).toHaveTextContent('Aggregators take up to 30%');
  });

  // AC1 — three numbered steps
  it('shows how to start in three steps', () => {
    renderWithTexts(<StartStepsSection />, 'ru');

    const steps = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(steps.map((step) => step.querySelector('h3')?.textContent)).toEqual([
      'Зарегистрируйте ресторан',
      'Загрузите фото меню',
      'Поставьте коды на столы',
    ]);
  });

  // AC1 — six questions, every answer open (developer, 2026-11-23); the balance's
  // refund went with the balance
  it('lists the six questions, every answer open', () => {
    renderWithTexts(<QuestionsSection />, 'en');

    const questions = [...document.querySelectorAll('details')];
    expect(questions).toHaveLength(6);
    expect(questions.every((question) => question.open)).toBe(true);
    expect(questions[2]).toHaveTextContent(
      'What happens when AI reaches the limit?',
    );
    expect(document.body).not.toHaveTextContent('balance');
  });
});
