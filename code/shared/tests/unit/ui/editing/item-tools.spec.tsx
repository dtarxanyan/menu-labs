import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ItemTools } from '../../../../src/ui/editing/item-tools';

describe('ItemTools', () => {
  it('offers each tool by its name, and does what it is given', async () => {
    const hide = vi.fn();
    const edit = vi.fn();
    render(
      <ItemTools
        tools={[
          { kind: 'hide', label: 'Скрыть блюдо', onClick: hide },
          { kind: 'edit', label: 'Изменить блюдо', onClick: edit },
        ]}
      />,
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Скрыть блюдо' }));
    await user.click(screen.getByRole('button', { name: 'Изменить блюдо' }));
    expect(hide).toHaveBeenCalledTimes(1);
    expect(edit).toHaveBeenCalledTimes(1);
  });

  // AC6 — a cook with no tool on an item sees none there
  it('draws nothing with no tool', () => {
    const { container } = render(<ItemTools tools={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
