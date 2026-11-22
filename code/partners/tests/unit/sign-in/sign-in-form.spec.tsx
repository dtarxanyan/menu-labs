import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { goToAddress } from '@/forms/go-to-address';
import { SignInForm } from '@/sign-in/sign-in-form';
import {
  createFakeApiClient,
  FakeApiClientProvider,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';

vi.mock('@/forms/go-to-address', () => ({ goToAddress: vi.fn() }));

const apiClient = createFakeApiClient();
const signIn = apiClient.auth.signIn;
const demoAdminAddress =
  'http://demo.menulabs.localhost:4400/admin?code=one-time';

function renderSignInForm({
  restaurantAddress,
  language = 'en',
}: {
  restaurantAddress?: string;
  language?: 'hy' | 'en' | 'ru';
} = {}) {
  renderWithTexts(
    <FakeApiClientProvider apiClient={apiClient}>
      <SignInForm restaurantAddress={restaurantAddress} />
    </FakeApiClientProvider>,
    language,
  );
  return userEvent.setup();
}

async function signInAs(
  user: ReturnType<typeof userEvent.setup>,
  email: string,
  password: string,
) {
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('SignInForm', () => {
  afterEach(() => {
    vi.mocked(signIn).mockReset();
    vi.mocked(goToAddress).mockReset();
  });

  // AC4 — the page is in Armenian on a first visit
  it('is in Armenian when the page is', () => {
    renderSignInForm({ language: 'hy' });

    expect(screen.getByLabelText('Գաղտնաբառ')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Մուտք գործել' }),
    ).toBeInTheDocument();
  });

  // ML-0015 AC12
  it.each([
    ['hy' as const, ['name@example.com', 'Ձեր գաղտնաբառը']],
    ['en' as const, ['name@example.com', 'Your password']],
    ['ru' as const, ['name@example.com', 'Ваш пароль']],
  ])(
    'shows a placeholder with an example in every field, in %s',
    (language, placeholders) => {
      renderSignInForm({ language });

      expect(
        Array.from(document.querySelectorAll('input')).map((field) =>
          field.getAttribute('placeholder'),
        ),
      ).toEqual(placeholders);
    },
  );

  // AC3 — the right email and password reach the restaurant's admin with a code
  it('signs in with no restaurant and goes where the API says', async () => {
    vi.mocked(signIn).mockResolvedValue({
      outcome: 'success',
      data: { redirectUrl: demoAdminAddress },
    });
    const user = renderSignInForm();

    await signInAs(user, ' owner@demo.localhost ', 'demo-owner-password');

    expect(signIn).toHaveBeenCalledWith({
      email: 'owner@demo.localhost',
      password: 'demo-owner-password',
    });
    expect(goToAddress).toHaveBeenCalledWith(demoAdminAddress);
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
  });

  // AC7 — opened carrying a restaurant's address, that address is sent along
  it('sends the restaurant asking, when the page was opened with one', async () => {
    vi.mocked(signIn).mockResolvedValue({
      outcome: 'success',
      data: { redirectUrl: demoAdminAddress },
    });
    const user = renderSignInForm({
      restaurantAddress: 'demo.menulabs.localhost',
    });

    await signInAs(user, 'owner@demo.localhost', 'demo-owner-password');

    expect(signIn).toHaveBeenCalledWith({
      email: 'owner@demo.localhost',
      password: 'demo-owner-password',
      restaurant: 'demo.menulabs.localhost',
    });
    expect(goToAddress).toHaveBeenCalledWith(demoAdminAddress);
  });

  // AC3 — wrong email or password
  it('says "Wrong email or password" and stays', async () => {
    vi.mocked(signIn).mockResolvedValue({
      outcome: 'error',
      statusCode: 401,
      message: 'wrongEmailOrPassword',
    });
    const user = renderSignInForm();

    await signInAs(user, 'owner@demo.localhost', 'not-the-password');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Wrong email or password',
    );
    expect(goToAddress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  // AC3 — after 5 failures
  it('says "Too many attempts, try again later" when sign-in is blocked', async () => {
    vi.mocked(signIn).mockResolvedValue({
      outcome: 'error',
      statusCode: 429,
      message: 'tooManyAttempts',
    });
    const user = renderSignInForm();

    await signInAs(user, 'owner@demo.localhost', 'demo-owner-password');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many attempts, try again later',
    );
  });

  // A short password is a wrong password, answered by the API like any other (FR8).
  it('sends a short password instead of refusing it in the browser', async () => {
    vi.mocked(signIn).mockResolvedValue({
      outcome: 'error',
      statusCode: 401,
      message: 'wrongEmailOrPassword',
    });
    const user = renderSignInForm();

    await signInAs(user, 'owner@demo.localhost', 'short');

    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it('shows why each field fails, under it, and sends nothing', async () => {
    const user = renderSignInForm();

    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.getByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('says something went wrong when no answer comes, keeping the email', async () => {
    vi.mocked(signIn).mockResolvedValue({ outcome: 'networkFailure' });
    const user = renderSignInForm();

    await signInAs(user, 'owner@demo.localhost', 'demo-owner-password');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    expect(screen.getByLabelText('Email')).toHaveValue('owner@demo.localhost');
  });
});
