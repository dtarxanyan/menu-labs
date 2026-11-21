import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SwitchField } from '../../../../src/ui/editing/switch-field';

describe('SwitchField', () => {
  it('names its switch, says what it does, and turns', async () => {
    const change = vi.fn();
    render(
      <SwitchField
        label="Показывать гостям"
        hint="Выключите — категория пропадёт из всех меню"
        checked
        onCheckedChange={change}
      />,
    );

    const toggle = screen.getByRole('switch', { name: /Показывать гостям/ });
    expect(toggle).toBeChecked();
    expect(
      screen.getByText('Выключите — категория пропадёт из всех меню'),
    ).toBeInTheDocument();
    await userEvent.setup().click(toggle);
    expect(change).toHaveBeenCalledWith(false);
  });
});
