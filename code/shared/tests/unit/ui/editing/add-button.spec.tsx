import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddButton } from '../../../../src/ui/editing/add-button';
import { PublishRow } from '../../../../src/ui/editing/publish-row';

describe('AddButton', () => {
  it('adds when pressed', async () => {
    const add = vi.fn();
    render(<AddButton label="Блюдо" onClick={add} />);

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Блюдо' }));

    expect(add).toHaveBeenCalledTimes(1);
  });
});

describe('PublishRow', () => {
  it('shows whether it is published, and reports the change', async () => {
    const change = vi.fn();
    render(
      <PublishRow
        label="Меню опубликовано"
        description="Гости видят его"
        published
        onPublishedChange={change}
      />,
    );

    const publishSwitch = screen.getByRole('switch', {
      name: /Меню опубликовано/,
    });
    expect(publishSwitch).toBeChecked();
    await userEvent.setup().click(publishSwitch);
    expect(change).toHaveBeenCalledWith(false);
  });
});
