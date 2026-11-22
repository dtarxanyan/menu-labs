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

  // ML-0020 — "New dish" opened from the pick sheet goes back to it
  it('offers "Back" only when given, and goes back without closing', async () => {
    const onBack = vi.fn();
    const props = renderSheet({ back: { label: 'Назад', onClick: onBack } });

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Назад' }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(props.onOpenChange).not.toHaveBeenCalled();
  });

  it('has no "Back" otherwise', () => {
    renderSheet();

    expect(
      screen.queryByRole('button', { name: 'Назад' }),
    ).not.toBeInTheDocument();
  });
});
