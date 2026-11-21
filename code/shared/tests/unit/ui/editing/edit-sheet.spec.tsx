import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditSheet } from '../../../../src/ui/editing/edit-sheet';

function renderSheet(overrides: Partial<Parameters<typeof EditSheet>[0]> = {}) {
  const props = {
    open: true,
    onOpenChange: vi.fn(),
    title: 'Блюдо',
    saveLabel: 'Сохранить',
    cancelLabel: 'Отмена',
    onSave: vi.fn(),
    saving: false,
    ...overrides,
  };
  render(
    <EditSheet {...props}>
      <input aria-label="Цена" />
    </EditSheet>,
  );
  return props;
}

describe('EditSheet', () => {
  it('shows its title and fields, and saves', async () => {
    const props = renderSheet();

    expect(screen.getByRole('dialog', { name: 'Блюдо' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Цена' })).toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(props.onSave).toHaveBeenCalledTimes(1);
  });

  it('closes on "Cancel"', async () => {
    const props = renderSheet();

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Отмена' }));

    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('lets nothing be sent twice while saving', () => {
    renderSheet({ saving: true });

    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
  });

  it('shows an error no field can show above the buttons', () => {
    renderSheet({ error: 'Не удалось сохранить. Попробуйте ещё раз.' });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Не удалось сохранить. Попробуйте ещё раз.',
    );
  });
});
