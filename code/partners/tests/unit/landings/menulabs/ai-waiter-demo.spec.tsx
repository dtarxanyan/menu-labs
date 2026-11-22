import { render, screen } from '@testing-library/react';
import { AiWaiterDemo } from '@/landings/menulabs/ai-waiter-demo';

describe('AiWaiterDemo', () => {
  // AC1 — the AI waiter answers the guest in their own language, and sells
  it('shows a guest’s chat in French, with what the waiter suggests', () => {
    render(<AiWaiterDemo />);

    expect(
      screen.getByText('Qu’est-ce qui va bien avec le khorovats ?'),
    ).toBeInTheDocument();
    expect(screen.getByText(/goûtez notre gata maison/)).toBeInTheDocument();
    expect(screen.getByText('+ Gata · 900 ֏')).toBeInTheDocument();
    expect(screen.getByText('Serveur IA')).toBeInTheDocument();
  });
});
