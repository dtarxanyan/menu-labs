import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChoiceRow } from '../../../../src/ui/editing/choice-row';
import { OutsideSection } from '../../../../src/ui/editing/outside-section';

describe('OutsideSection', () => {
  it('lists what is in none, with a count, and tells the app which one is put back', async () => {
    const onPick = vi.fn();
    render(
      <OutsideSection
        title="Без категории"
        description="Блюда, которых нет ни в одной категории. Гости их не видят."
        items={[
          { id: 'tan', name: 'Тан', note: '600 ֏' },
          { id: 'water', name: 'Вода' },
        ]}
        buttonLabel="В категорию"
        onPick={onPick}
      />,
    );

    const section = screen.getByRole('region', { name: /Без категории/ });
    expect(within(section).getByText('2')).toBeInTheDocument();
    expect(within(section).getByText('600 ֏')).toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'В категорию: Вода' }));
    expect(onPick).toHaveBeenCalledWith('water');
  });
});

describe('ChoiceRow', () => {
  it('is one button: its title and note', async () => {
    const onClick = vi.fn();
    render(<ChoiceRow title="Напитки" note="2 блюда" onClick={onClick} />);

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: /^Напитки\s*2 блюда$/ }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
