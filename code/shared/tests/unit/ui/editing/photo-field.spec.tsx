import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PhotoField } from '../../../../src/ui/editing/photo-field';

const texts = { choose: 'Загрузить', replace: 'Заменить', none: 'Нет фото' };

function renderField(
  overrides: Partial<Parameters<typeof PhotoField>[0]> = {},
) {
  const props = {
    label: 'Фото',
    imageAddress: null,
    aspectRatio: '16 / 10',
    texts,
    accept: 'image/jpeg,image/png,image/webp,image/heic',
    progress: null,
    onFileChosen: vi.fn(),
    ...overrides,
  };
  const view = render(<PhotoField {...props} />);
  return { props, ...view };
}

describe('PhotoField', () => {
  it('offers to upload when there is no photo', () => {
    renderField();

    expect(screen.getByText('Нет фото')).toBeInTheDocument();
    expect(screen.getByText('Загрузить')).toBeInTheDocument();
  });

  it('shows the photo and offers to replace it', () => {
    const { container } = renderField({
      imageAddress: 'https://images.example/omelette',
    });

    expect(container.querySelector('img')).toHaveAttribute(
      'src',
      'https://images.example/omelette',
    );
    expect(screen.getByText('Заменить')).toBeInTheDocument();
  });

  it('hands over the file chosen', async () => {
    const { props } = renderField();
    const file = new File(['jpeg'], 'omelette.jpg', { type: 'image/jpeg' });

    await userEvent.setup().upload(screen.getByLabelText('Загрузить'), file);

    expect(props.onFileChosen).toHaveBeenCalledWith(file);
  });

  it('shows the upload’s progress and the error', () => {
    renderField({ progress: 40, error: 'Файл больше 10 МБ' });

    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '40',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Файл больше 10 МБ');
  });
});
