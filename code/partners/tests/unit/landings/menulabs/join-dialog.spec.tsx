import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { goToAddress } from '@/forms/go-to-address';
import { MenulabsLanding } from '@/landings/menulabs/menulabs-landing';
import {
  createFakeApiClient,
  FakeApiClientProvider,
} from '../../../support/fake-api-client';
import { renderWithTexts } from '../../../support/render-with-texts';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/forms/go-to-address', () => ({ goToAddress: vi.fn() }));

const apiClient = createFakeApiClient();

function renderLanding({
  restaurantAddress,
  language = 'en',
}: { restaurantAddress?: string; language?: 'hy' | 'en' | 'ru' } = {}) {
  renderWithTexts(
    <FakeApiClientProvider apiClient={apiClient}>
      <MenulabsLanding
        partnerName="MenuLabs"
        restaurantAddress={restaurantAddress}
      />
    </FakeApiClientProvider>,
    language,
  );
  return userEvent.setup();
}

/** The address the page is open on, as a link or a redirect would leave it. */
function openAddress(address: string) {
  window.history.replaceState(null, '', address);
}

describe('the sign-up and sign-in dialog', () => {
  afterEach(() => {
    openAddress('/');
    vi.mocked(apiClient.auth.signIn).mockReset();
    vi.mocked(goToAddress).mockReset();
  });

  it('is closed on a plain visit', () => {
    renderLanding();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  // AC2 — "Sign in" opens the dialog on sign-in, its first field ready
  it('opens on sign-in from the header', async () => {
    const user = renderLanding();

    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    const dialog = await screen.findByRole('dialog', { name: 'Welcome back' });
    expect(
      within(dialog).getByRole('tab', { name: 'Sign in' }),
    ).toHaveAttribute('aria-selected', 'true');
    await vi.waitFor(() =>
      expect(within(dialog).getByLabelText('Email')).toHaveFocus(),
    );
  });

  // AC2 — the other tab is one press away, from the tabs or the line under the form
  it('switches between sign-in and sign-up', async () => {
    const user = renderLanding();
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: 'Sign up' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName(
      'Sign up your restaurant',
    );
    expect(within(dialog).getByLabelText('Restaurant name')).toBeVisible();

    await user.click(within(dialog).getByRole('tab', { name: 'Sign in' }));
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Welcome back');
  });

  // AC3 — the addresses other apps link to open the dialog at once
  it.each([
    ['/#signup', 'Sign up your restaurant', 'Sign up'],
    ['/#signin', 'Welcome back', 'Sign in'],
  ])('opens at once on %s', async (address, title, tab) => {
    openAddress(address);
    renderLanding();

    const dialog = await screen.findByRole('dialog', { name: title });
    expect(within(dialog).getByRole('tab', { name: tab })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  // AC3 — a link followed on the page already open
  it('opens when the hash changes', async () => {
    renderLanding();

    act(() => {
      openAddress('/#signup');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(
      await screen.findByRole('dialog', { name: 'Sign up your restaurant' }),
    ).toBeInTheDocument();
  });

  // AC3, AC6 — sent by the SSO endpoint: signing in returns to that restaurant
  it('signs in for the restaurant named in the address', async () => {
    vi.mocked(apiClient.auth.signIn).mockResolvedValue({
      outcome: 'success',
      data: {
        redirectUrl: 'http://demo.menulabs.localhost:4400/admin?code=one-time',
      },
    });
    openAddress('/?restaurant=demo.menulabs.localhost#signin');
    const user = renderLanding({
      restaurantAddress: 'demo.menulabs.localhost',
    });
    const dialog = await screen.findByRole('dialog', { name: 'Welcome back' });

    await user.type(
      within(dialog).getByLabelText('Email'),
      'owner@example.com',
    );
    await user.type(within(dialog).getByLabelText('Password'), 'a-password');
    // The form's own button; the tab of the same name is a tab, not a button.
    await user.click(within(dialog).getByRole('button', { name: 'Sign in' }));

    expect(apiClient.auth.signIn).toHaveBeenCalledWith({
      email: 'owner@example.com',
      password: 'a-password',
      restaurant: 'demo.menulabs.localhost',
    });
    expect(goToAddress).toHaveBeenCalledWith(
      'http://demo.menulabs.localhost:4400/admin?code=one-time',
    );
  });

  // AC3 — closed, the hash leaves the address, so a reload does not open it again
  it('takes the hash out of the address when closed, keeping the query', async () => {
    openAddress('/?restaurant=demo.menulabs.localhost#signin');
    const user = renderLanding();
    const dialog = await screen.findByRole('dialog');

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(window.location.search).toBe('?restaurant=demo.menulabs.localhost');
  });

  // AC7 — the forms' placeholders, in the page's language
  it.each([
    ['hy' as const, 'Ռեստորան «Արարատ»'],
    ['ru' as const, 'Ресторан «Арарат»'],
    ['en' as const, 'Ararat Restaurant'],
  ])('shows the forms in %s', async (language, restaurantPlaceholder) => {
    openAddress('/#signup');
    renderLanding({ language });

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByPlaceholderText(restaurantPlaceholder),
    ).toBeInTheDocument();
  });
});
