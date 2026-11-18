import { render, screen } from '@testing-library/react';
import { BottomBar } from '../../../src/ui/bottom-bar';

describe('BottomBar', () => {
  it('puts what it is given in its places, start and end', () => {
    render(
      <BottomBar
        start={<button type="button">Меню</button>}
        end={<button type="button">Вид</button>}
      />,
    );

    expect(
      screen.getAllByRole('button').map((button) => button.textContent),
    ).toEqual(['Меню', 'Вид']);
  });

  it('draws nothing of its own in an empty place', () => {
    render(<BottomBar end={<button type="button">Вид</button>} />);

    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});
