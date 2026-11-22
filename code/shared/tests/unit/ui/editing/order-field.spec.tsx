import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OrderField } from '../../../../src/ui/editing/order-field';

const labels = {
  place: 'Место',
  outOf: (count: number) => `из ${count}`,
  up: 'Выше',
  down: 'Ниже',
  placeholder: 'напр. 3',
  wholeNumber: 'Впишите целое число, например 3',
};

function renderField(sortOrder: number, onMove = vi.fn()) {
  render(
    <OrderField
      sortOrder={sortOrder}
      count={5}
      labels={labels}
      onMove={onMove}
    />,
  );
  return { onMove, field: screen.getByLabelText('Место') };
}

describe('OrderField', () => {
  it('shows the place among how many', () => {
    const { field } = renderField(2);

    expect(field).toHaveValue('2');
    expect(screen.getByText('из 5')).toBeInTheDocument();
  });

  // AC3 — 9 typed for one dish of five, 0 for another: sent as typed; the API puts them
  // last and first
  it.each(['9', '0'])('sends %s as typed, on Enter', async (typed) => {
    const { onMove, field } = renderField(3);

    const user = userEvent.setup();
    await user.clear(field);
    await user.type(field, `${typed}{Enter}`);

    expect(onMove).toHaveBeenCalledWith(Number(typed));
  });

  it('sends what was typed when the field is left', async () => {
    const { onMove, field } = renderField(3);

    const user = userEvent.setup();
    await user.clear(field);
    await user.type(field, '1');
    await user.tab();

    expect(onMove).toHaveBeenCalledWith(1);
  });

  it('refuses anything but a whole number, under the strip, and sends nothing', async () => {
    const { onMove, field } = renderField(3);

    const user = userEvent.setup();
    await user.clear(field);
    await user.type(field, '2.5{Enter}');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Впишите целое число, например 3',
    );
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(onMove).not.toHaveBeenCalled();
  });

  it('sends nothing for the place it already has, or for an emptied field', async () => {
    const { onMove, field } = renderField(3);

    const user = userEvent.setup();
    await user.clear(field);
    await user.type(field, '3{Enter}');
    await user.clear(field);
    await user.tab();

    expect(onMove).not.toHaveBeenCalled();
    expect(field).toHaveValue('3');
  });

  // AC2 — "up" moves a dish one place up
  it('moves one place up or down', async () => {
    const { onMove } = renderField(3);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Выше' }));
    await user.click(screen.getByRole('button', { name: 'Ниже' }));

    expect(onMove).toHaveBeenNthCalledWith(1, 2);
    expect(onMove).toHaveBeenNthCalledWith(2, 4);
  });

  it('offers no "up" to the first and no "down" to the last', () => {
    const { unmount } = render(
      <OrderField sortOrder={1} count={5} labels={labels} onMove={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Выше' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ниже' })).toBeEnabled();
    unmount();

    render(
      <OrderField sortOrder={5} count={5} labels={labels} onMove={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: 'Ниже' })).toBeDisabled();
  });

  // AC6 — the field carries a placeholder with an example
  it('carries the example it is given as its placeholder', () => {
    renderField(2);

    expect(screen.getByPlaceholderText('напр. 3')).toBeInTheDocument();
  });

  it('keeps the field and the arrows alone when compact, the place named for a screen reader', () => {
    render(
      <OrderField
        sortOrder={2}
        count={5}
        labels={labels}
        onMove={vi.fn()}
        compact
      />,
    );

    expect(screen.getByLabelText('Место')).toHaveValue('2');
    expect(screen.queryByText('из 5')).not.toBeInTheDocument();
  });

  it('puts the handle it is given in front', () => {
    render(
      <OrderField
        sortOrder={2}
        count={5}
        labels={labels}
        onMove={vi.fn()}
        handle={<button type="button">Перетащить</button>}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'Перетащить' }),
    ).toBeInTheDocument();
  });

  it('shows a new place when the list has moved', () => {
    const { rerender } = render(
      <OrderField sortOrder={2} count={5} labels={labels} onMove={vi.fn()} />,
    );
    rerender(
      <OrderField sortOrder={4} count={5} labels={labels} onMove={vi.fn()} />,
    );

    expect(screen.getByLabelText('Место')).toHaveValue('4');
  });

  // Review of ML-0020: 0 typed on the first stays first, and the field said "0"
  it('shows its place again when the move leaves it where it was', async () => {
    const { onMove, field } = renderField(1);

    const user = userEvent.setup();
    await user.clear(field);
    await user.type(field, '0{Enter}');

    expect(onMove).toHaveBeenCalledWith(0);
    expect(field).toHaveValue('1');
  });
});
