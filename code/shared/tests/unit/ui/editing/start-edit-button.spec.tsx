import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StartEditButton } from '../../../../src/ui/editing/start-edit-button';

describe('StartEditButton', () => {
  it('starts editing when pressed', async () => {
    const start = vi.fn();
    render(<StartEditButton label="Редактировать" onClick={start} />);

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Редактировать' }));

    expect(start).toHaveBeenCalledTimes(1);
  });
});
