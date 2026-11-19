import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ViewSwitch } from '../../../src/ui/view-switch';

const labels = { group: 'Вид', photos: 'Большие фото', list: 'Списком' };

describe('ViewSwitch', () => {
  it('marks the current view', () => {
    render(<ViewSwitch value="photos" onChange={vi.fn()} labels={labels} />);

    expect(
      screen.getByRole('button', { name: 'Большие фото' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Списком' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('reports the view chosen', async () => {
    const choose = vi.fn();
    render(<ViewSwitch value="photos" onChange={choose} labels={labels} />);

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Списком' }));

    expect(choose).toHaveBeenCalledWith('list');
  });
});
