import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WarningMark } from '../../../src/ui/warning-mark';

const label = 'Menu deleted';
const text = 'This menu is deleted. A scan opens the menu «Main».';

describe('WarningMark', () => {
  it('is a button named by its label, its text closed', () => {
    render(<WarningMark label={label} text={text} />);

    expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    expect(screen.queryByText(text)).toBeNull();
  });

  it('opens its text on a tap, and closes it on another', async () => {
    render(<WarningMark label={label} text={text} />);
    const button = screen.getByRole('button', { name: label });

    // A finger: a click with no mouse over the button first.
    fireEvent.click(button);
    expect(await screen.findByText(text)).toBeInTheDocument();

    fireEvent.click(button);
    expect(screen.queryByText(text)).toBeNull();
  });

  it('keeps its text open when a mouse clicks it, and closes it with Esc', async () => {
    const user = userEvent.setup();
    render(<WarningMark label={label} text={text} />);

    await user.click(screen.getByRole('button', { name: label }));
    expect(await screen.findByText(text)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByText(text)).toBeNull();
  });

  it('opens its text while a mouse is over it', async () => {
    const user = userEvent.setup();
    render(<WarningMark label={label} text={text} />);

    await user.hover(screen.getByRole('button', { name: label }));
    expect(await screen.findByText(text)).toBeInTheDocument();

    await user.unhover(screen.getByRole('button', { name: label }));
    expect(screen.queryByText(text)).toBeNull();
  });

  it('does not open on a finger resting on it, only on its tap', () => {
    render(<WarningMark label={label} text={text} />);

    fireEvent.pointerEnter(screen.getByRole('button', { name: label }), {
      pointerType: 'touch',
    });

    expect(screen.queryByText(text)).toBeNull();
  });
});
