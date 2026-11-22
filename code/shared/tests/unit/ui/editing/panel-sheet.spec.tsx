import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PanelSheet } from '../../../../src/ui/editing/panel-sheet';

describe('PanelSheet', () => {
  it('shows its title, what it is about and what it holds, and closes by its one button', async () => {
    const onOpenChange = vi.fn();
    render(
      <PanelSheet
        open
        onOpenChange={onOpenChange}
        title="Порядок категорий"
        description="В меню «Основное меню»."
        closeLabel="Готово"
      >
        <p>Завтрак</p>
      </PanelSheet>,
    );

    const sheet = screen.getByRole('dialog', { name: 'Порядок категорий' });
    expect(sheet).toHaveAccessibleDescription('В меню «Основное меню».');
    expect(sheet).toHaveTextContent('Завтрак');

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Готово' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
