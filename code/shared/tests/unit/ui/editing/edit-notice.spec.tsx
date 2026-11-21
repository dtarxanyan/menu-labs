import { render, screen } from '@testing-library/react';
import { EditNotice } from '../../../../src/ui/editing/edit-notice';

describe('EditNotice', () => {
  it.each([
    ['saved', 'Сохранено'],
    ['failed', 'Не удалось сохранить. Попробуйте ещё раз.'],
  ] as const)('tells a %s edit, for a screen reader too', (kind, text) => {
    render(<EditNotice kind={kind} text={text} />);

    expect(screen.getByRole('status')).toHaveTextContent(text);
  });
});
