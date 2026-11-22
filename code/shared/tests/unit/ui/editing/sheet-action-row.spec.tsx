import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SheetActionRow } from '../../../../src/ui/editing/sheet-action-row';

describe('SheetActionRow', () => {
  it('says what the action is and what happens, and tells the app when pressed', async () => {
    const onClick = vi.fn();
    render(
      <SheetActionRow
        title="Убрать из «Напитки»"
        note="Останется в других категориях."
        buttonLabel="Убрать"
        onClick={onClick}
      />,
    );

    expect(screen.getByText('Убрать из «Напитки»')).toBeInTheDocument();
    expect(
      screen.getByText('Останется в других категориях.'),
    ).toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Убрать' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
