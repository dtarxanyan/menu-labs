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
  return renderHook(() =>
    useForm({ defaultValues: { email: '', password: '' } }),
  ).result;
}

describe('applyApiError', () => {
  // AC2 — the API's field checks show under their fields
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
            email: ['invalidEmail'],
            password: ['tooShort', 'notText'],
          },
        },
        errorText,
      );
    });

    expect(commonError).toBeUndefined();
    expect(form.current.getFieldState('email').error?.message).toBe(
      'Enter a valid email',
    );
    expect(form.current.getFieldState('password').error?.message).toBe(
      'At least 8 characters',
    );
  });

  // AC2 — "This email is already registered" comes with no fields
  it("shows the API's message as the common error", () => {
    const form = renderTwoFieldForm();

    expect(
      applyApiError(
        form.current,
        {
          outcome: 'error',
          statusCode: 409,
          message: 'emailAlreadyRegistered',
        },
        errorText,
      ),
    ).toBe('This email is already registered');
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
