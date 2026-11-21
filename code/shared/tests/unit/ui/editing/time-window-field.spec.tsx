import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TimeWindowField } from '../../../../src/ui/editing/time-window-field';

const labels = { startsAt: 'С', endsAt: 'До' };
const breakfast = { startsAt: '08:00', endsAt: '12:00' };

describe('TimeWindowField', () => {
  it('says all day with no window, and starts one from the default', async () => {
    const change = vi.fn();
    render(
      <TimeWindowField
        label="Время показа"
        allDayText="Весь день"
        value={null}
        onChange={change}
        defaultWindow={breakfast}
        labels={labels}
      />,
    );

    expect(screen.getByText('Весь день')).toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole('switch', { name: /Время показа/ }));
    expect(change).toHaveBeenCalledWith(breakfast);
  });

  it('changes either end, 24-hour', () => {
    const change = vi.fn();
    render(
      <TimeWindowField
        label="Время показа"
        allDayText="Весь день"
        value={breakfast}
        onChange={change}
        defaultWindow={breakfast}
        labels={labels}
      />,
    );

    fireEvent.change(screen.getByLabelText('До'), {
      target: { value: '02:00' },
    });

    expect(change).toHaveBeenCalledWith({ startsAt: '08:00', endsAt: '02:00' });
  });

  it('goes back to all day', async () => {
    const change = vi.fn();
    render(
      <TimeWindowField
        label="Время показа"
        allDayText="Весь день"
        value={breakfast}
        onChange={change}
        defaultWindow={breakfast}
        labels={labels}
        error="Конец не может совпадать с началом"
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Конец не может совпадать с началом',
    );
    await userEvent
      .setup()
      .click(screen.getByRole('switch', { name: /Время показа/ }));
    expect(change).toHaveBeenCalledWith(null);
  });
});
