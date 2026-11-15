import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { goToAddress } from '@/forms/go-to-address';
import { SignUpForm } from '@/sign-up/sign-up-form';
import {
  createFakeApiClient,
  FakeApiClientProvider,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';

vi.mock('@/forms/go-to-address', () => ({ goToAddress: vi.fn() }));

const apiClient = createFakeApiClient();
const signUp = apiClient.auth.signUp;
const adminAddress =
  'http://burger-house.menulabs.localhost:4400/admin?code=one-time';

function renderSignUpForm(language: 'hy' | 'en' | 'ru' = 'en') {
  renderWithTexts(
    <FakeApiClientProvider apiClient={apiClient}>
      <SignUpForm />
    </FakeApiClientProvider>,
    language,
  );
  return userEvent.setup();
}

async function fillIn(
  user: ReturnType<typeof userEvent.setup>,
  values: Partial<
    Record<'name' | 'email' | 'password' | 'confirmation', string>
  >,
) {
  const fields = {
    name: 'Restaurant name',
    email: 'Email',
    password: 'Password',
    confirmation: 'Repeat the password',
  } as const;
  for (const [field, value] of Object.entries(values)) {
    await user.type(
      screen.getByLabelText(fields[field as keyof typeof fields]),
      value,
    );
  }
}

const validValues = {
  name: '  Burger House ',
  email: 'owner@burger.am',
  password: 'a-long-password',
  confirmation: 'a-long-password',
};

describe('SignUpForm', () => {
  afterEach(() => {
    vi.mocked(signUp).mockReset();
    vi.mocked(goToAddress).mockReset();
  });

  // AC4 — the page is in Armenian on a first visit
  it('is in Armenian when the page is', () => {
    renderSignUpForm('hy');

    expect(
      screen.getByRole('heading', { name: 'Գրանցեք ձեր ռեստորանը' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Ռեստորանի անունը')).toBeInTheDocument();
  });

  // ML-0015 AC12
  it.each([
    [
      'hy' as const,
      [
        'Ռեստորան «Արարատ»',
        'name@example.com',
        'Առնվազն 8 նիշ',
        'Նույն գաղտնաբառը',
      ],
    ],
    [
      'en' as const,
      [
        'Ararat Restaurant',
        'name@example.com',
        'At least 8 characters',
        'The same password again',
      ],
    ],
    [
      'ru' as const,
      [
        'Ресторан «Арарат»',
        'name@example.com',
        'Не меньше 8 символов',
        'Тот же пароль ещё раз',
      ],
    ],
  ])(
    'shows a placeholder with an example in every field, in %s',
    (language, placeholders) => {
      renderSignUpForm(language);

      expect(
        Array.from(document.querySelectorAll('input')).map((field) =>
          field.getAttribute('placeholder'),
        ),
      ).toEqual(placeholders);
    },
  );

  // AC1 — a valid sign-up sends the browser to the restaurant's admin with a code
  it('signs up with the four fields and goes where the API says', async () => {
    vi.mocked(signUp).mockResolvedValue({
      outcome: 'success',
      data: { redirectUrl: adminAddress },
    });
    const user = renderSignUpForm();

    await fillIn(user, validValues);
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(signUp).toHaveBeenCalledWith({
      restaurantName: 'Burger House',
      email: 'owner@burger.am',
      password: 'a-long-password',
      passwordConfirmation: 'a-long-password',
    });
    expect(goToAddress).toHaveBeenCalledWith(adminAddress);
    // The browser is leaving; the form must not be sent a second time.
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeDisabled();
  });

  // AC2 — each field's message under it, and nothing is sent
  it('shows why each field fails, under it, and sends nothing', async () => {
    const user = renderSignUpForm();

    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(screen.getAllByText('Required')).toHaveLength(4);
    expect(signUp).not.toHaveBeenCalled();
  });

  // AC2
  it.each([
    [
      'a bad email',
      { ...validValues, email: 'not-an-email' },
      'Enter a valid email',
    ],
    [
      'a 7-character password',
      { ...validValues, password: 'seven77', confirmation: 'seven77' },
      'At least 8 characters',
    ],
    [
      'a 129-character password',
      {
        ...validValues,
        password: 'p'.repeat(129),
        confirmation: 'p'.repeat(129),
      },
      'Too long',
    ],
    [
      'a different confirmation',
      { ...validValues, confirmation: 'another-password' },
      'Does not match the password',
    ],
    [
      'a 121-character name',
      { ...validValues, name: 'n'.repeat(121) },
      'Too long',
    ],
    // ML-0015 AC11
    [
      'a name of emoji only',
      { ...validValues, name: '🍔🍔' },
      'Use Armenian, Russian or Latin letters, digits and these signs: & \' - . , ( ) « » “ ” " ’ –',
    ],
    [
      'a name of signs only',
      { ...validValues, name: '!!!' },
      'Use Armenian, Russian or Latin letters, digits and these signs: & \' - . , ( ) « » “ ” " ’ –',
    ],
  ])('refuses %s in the browser', async (_case, values, message) => {
    const user = renderSignUpForm();

    await fillIn(user, values);
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it('clears a field’s message as soon as the field is fixed', async () => {
    const user = renderSignUpForm();
    await fillIn(user, { ...validValues, email: 'not-an-email' });
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    await user.clear(screen.getByLabelText('Email'));
    await user.type(screen.getByLabelText('Email'), 'owner@burger.am');

    expect(screen.queryByText('Enter a valid email')).not.toBeInTheDocument();
  });

  // AC2 — the API's field checks show under their fields, and the page stays
  it("shows the API's field codes under their fields", async () => {
    vi.mocked(signUp).mockResolvedValue({
      outcome: 'error',
      statusCode: 400,
      message: 'validationFailed',
      fields: { email: ['invalidEmail'] },
    });
    const user = renderSignUpForm();

    await fillIn(user, validValues);
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(goToAddress).not.toHaveBeenCalled();
  });

  // AC2 — an email already registered, and the page stays
  it('says the email is already registered, above the button', async () => {
    vi.mocked(signUp).mockResolvedValue({
      outcome: 'error',
      statusCode: 409,
      message: 'emailAlreadyRegistered',
    });
    const user = renderSignUpForm();

    await fillIn(user, validValues);
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This email is already registered',
    );
    expect(goToAddress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeEnabled();
  });

  it('keeps the button disabled while the request is in flight', async () => {
    let answerSignUp: (
      result: Awaited<ReturnType<typeof signUp>>,
    ) => void = () => undefined;
    vi.mocked(signUp).mockReturnValue(
      new Promise((resolve) => {
        answerSignUp = resolve;
      }),
    );
    const user = renderSignUpForm();

    await fillIn(user, validValues);
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(screen.getByRole('button', { name: 'Sign up' })).toBeDisabled();
    answerSignUp({ outcome: 'networkFailure' });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeEnabled();
    expect(screen.getByLabelText('Email')).toHaveValue('owner@burger.am');
  });
});
