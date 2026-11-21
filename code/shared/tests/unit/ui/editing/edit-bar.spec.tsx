import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditBar } from '../../../../src/ui/editing/edit-bar';

describe('EditBar', () => {
  it('names what is edited, leads to the admin and finishes', async () => {
    const done = vi.fn();
    render(
      <EditBar
        title="Редактирование"
        toAdmin={{
          label: 'В админку',
          address: 'http://demo.menulabs.localhost:4400/admin',
        }}
        done={{ label: 'Готово', onClick: done }}
      />,
    );

    expect(screen.getByText('Редактирование')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'В админку' })).toHaveAttribute(
      'href',
      'http://demo.menulabs.localhost:4400/admin',
    );
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Готово' }));
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('shows no way to the admin when there is none', () => {
    render(
      <EditBar
        title="Редактирование"
        toAdmin={null}
        done={{ label: 'Готово', onClick: vi.fn() }}
      />,
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
