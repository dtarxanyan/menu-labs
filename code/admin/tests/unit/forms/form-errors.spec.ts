import { act, renderHook } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { applyApiError, type ErrorText } from '@/forms/form-errors';
import commonInEnglish from '../../../intl/common/en.json';

// The real English texts, looked up the way the forms look them up.
const errorText: ErrorText = (key) => {
  const [group, code] = key.split('.') as [
    keyof typeof commonInEnglish,
    string,
  ];
  return (commonInEnglish[group] as Record<string, string> | undefined)?.[code];
};

function renderTwoFieldForm() {
  return renderHook(() => useForm({ defaultValues: { name: '', menuId: '' } }))
    .result;
}

describe('applyApiError', () => {
  it('puts each field code under its field, with no common error', () => {
    const form = renderTwoFieldForm();

    let commonError: string | undefined;
    act(() => {
      commonError = applyApiError(
        form.current,
        {
          outcome: 'error',
          statusCode: 400,
          message: 'validationFailed',
          fields: {
            name: ['tooLong', 'notText'],
            menuId: ['required'],
          },
        },
        errorText,
      );
    });

    expect(commonError).toBeUndefined();
    expect(form.current.getFieldState('name').error?.message).toBe(
      'At most 120 characters',
    );
    expect(form.current.getFieldState('menuId').error?.message).toBe(
      'Required',
    );
  });

  it("shows the API's message as the common error", () => {
    const form = renderTwoFieldForm();

    expect(
      applyApiError(
        form.current,
        {
          outcome: 'error',
          statusCode: 404,
          message: 'notFound',
        },
        errorText,
      ),
    ).toBe(
      'Someone has just changed or deleted this. The list is up to date now: check it and try again.',
    );
  });

  it('falls back to "Something went wrong" for a code it has no text for', () => {
    const form = renderTwoFieldForm();

    expect(
      applyApiError(
        form.current,
        { outcome: 'error', statusCode: 500, message: 'internalError' },
        errorText,
      ),
    ).toBe('Something went wrong, try again');
  });

  it('falls back to "Something went wrong" for a field the form does not have', () => {
    const form = renderTwoFieldForm();

    expect(
      applyApiError(
        form.current,
        {
          outcome: 'error',
          statusCode: 400,
          message: 'validationFailed',
          fields: { restaurant: ['notText'] },
        },
        errorText,
      ),
    ).toBe('Something went wrong, try again');
  });

  it('says something went wrong when no answer came', () => {
    const form = renderTwoFieldForm();

    expect(
      applyApiError(form.current, { outcome: 'networkFailure' }, errorText),
    ).toBe('Something went wrong, try again');
  });
});
