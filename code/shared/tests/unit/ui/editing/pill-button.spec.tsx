import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PillButton } from '../../../../src/ui/editing/pill-button';

describe('PillButton', () => {
  it('is named by its words, its drawing hidden, and does what it is given', async () => {
    const onClick = vi.fn();
    render(
      <PillButton icon="order" label="Порядок категорий" onClick={onClick} />,
    );

    const button = screen.getByRole('button', { name: 'Порядок категорий' });
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await userEvent.setup().click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
