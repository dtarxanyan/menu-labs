import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from '../../../../src/ui/editing/confirm-dialog';

function renderDialog(open = true) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmDialog
      open={open}
      danger
      title="Убрать «Тан» из «Напитки»?"
      description="Останется в других категориях."
      confirmLabel="Убрать"
      cancelLabel="Отмена"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
}

describe('ConfirmDialog', () => {
  it('names the item and what happens', () => {
    renderDialog();

    const dialog = screen.getByRole('alertdialog', {
      name: 'Убрать «Тан» из «Напитки»?',
    });
    expect(dialog).toHaveAccessibleDescription(
      'Останется в других категориях.',
    );
  });

  it('does the action only when it is confirmed', async () => {
    const { onConfirm, onCancel } = renderDialog();

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Убрать' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('cancels with "Cancel" and with Esc', async () => {
    const { onConfirm, onCancel } = renderDialog();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Отмена' }));
    await user.keyboard('{Escape}');

    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows nothing when closed', () => {
    renderDialog(false);

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
