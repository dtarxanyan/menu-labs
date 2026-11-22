import { screen } from '@testing-library/react';
import { VoiceEditDemo } from '@/landings/menulabs/voice-edit-demo';
import { advanceDemo } from '../../../support/advance-demo';
import { renderWithTexts } from '../../../support/render-with-texts';

describe('VoiceEditDemo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // AC1 — the owner adds a dish by voice; the AI asks about gluten; the dish arrives
  it('takes a voice message, asks about gluten and adds the dish with its labels', async () => {
    renderWithTexts(<VoiceEditDemo />, 'en');
    expect(screen.getByText('Voice assistant')).toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();

    // The request arrives as a voice message, what was said written under it, whole.
    await advanceDemo(2600);
    expect(
      screen.getByRole('group', { name: 'You: Voice message, 0:08' }),
    ).toHaveTextContent(
      'Add lula kebab to Hot dishes for 2800. Ingredients: beef, lamb, onion, lavash.',
    );

    await advanceDemo(1000);
    expect(screen.getByText('Lula kebab')).toBeInTheDocument();
    expect(screen.getByText('Category: Hot dishes')).toBeInTheDocument();
    expect(screen.getByText('lamb')).toBeInTheDocument();

    await advanceDemo(2000);
    expect(screen.getByText('gluten')).toBeInTheDocument();
    expect(screen.getByText('Yes, mark it')).toBeInTheDocument();

    await advanceDemo(3700);
    expect(
      screen.getByRole('group', { name: 'You: Voice message, 0:02' }),
    ).toHaveTextContent('Yes, mark it.');

    await advanceDemo(2000);
    expect(screen.getByText('✓ Added by voice')).toBeInTheDocument();
    expect(screen.getByTestId('new-dish')).toHaveTextContent('Lula kebab');
    expect(screen.getByTestId('new-dish')).toHaveTextContent(
      '🌾 Contains gluten',
    );
    expect(screen.getByText('3 dishes')).toBeInTheDocument();
  });

  it('speaks Russian on a Russian page', async () => {
    renderWithTexts(<VoiceEditDemo />, 'ru');

    await advanceDemo(2600);

    expect(
      screen.getByRole('group', { name: 'Вы: Голосовое сообщение, 0:08' }),
    ).toHaveTextContent(/^.*Добавь в «Горячее» люля-кебаб за 2800/);
  });
});
