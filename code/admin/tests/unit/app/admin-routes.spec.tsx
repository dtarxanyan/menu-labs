// @vitest-environment-options {"url": "http://demo.menulabs.localhost:4400/admin/"}
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { AdminRoutes } from '@/app/admin-routes';
import { goToAddress } from '@/session/go-to-address';
import {
  createFakeApiClient,
  FakeApiClientProvider,
} from '../../support/fake-api-client';
import {
  rememberedLanguage,
  renderInAdmin,
} from '../../support/render-in-admin';

vi.mock('@/session/go-to-address', () => ({ goToAddress: vi.fn() }));

const apiClient = createFakeApiClient();
const signInUrl =
  'http://menulabs.localhost:3000/api/auth/sso?restaurant=demo.menulabs.localhost';
// The links on Demo Restaurant's address; the admin needs only the sign-in one.
const demoLinks = {
  partner: {
    name: 'MenuLabs',
    homeUrl: 'http://menulabs.localhost:4200/',
    signUpUrl: 'http://menulabs.localhost:4200/#signup',
    signInUrl: 'http://menulabs.localhost:4200/#signin',
  },
  restaurant: {
    homeUrl: 'http://demo.menulabs.localhost:4300/',
    adminUrl: 'http://demo.menulabs.localhost:4400/admin',
    signInUrl,
  },
};
const demoSession = {
  email: 'owner@demo.localhost',
  restaurant: { name: 'Demo Restaurant' },
};
// What the API allows the Owner and a Cook here, in part (ADR-0022).
const ownerActions = ['staffMenu.list', 'staffSpot.list', 'staffSpot.create'];
const cookActions: string[] = [];

function openAdminAt(address: string) {
  window.history.replaceState(null, '', address);
  renderInAdmin(
    <StrictMode>
      <FakeApiClientProvider apiClient={apiClient}>
        <AdminRoutes />
      </FakeApiClientProvider>
    </StrictMode>,
  );
}

describe('AdminRoutes', () => {
  beforeEach(() => {
    rememberedLanguage('en');
    apiClient.pages.getLinks.mockResolvedValue({
      outcome: 'success',
      data: demoLinks,
    });
    apiClient.rbac.getAllowedActions.mockResolvedValue({
      outcome: 'success',
      data: { actions: ownerActions },
    });
    // The tables page reads its list as it opens; these tests only need the page itself.
    apiClient.staff.spots.list.mockReturnValue(new Promise(() => undefined));
    apiClient.staff.menus.list.mockReturnValue(new Promise(() => undefined));
  });

  afterEach(() => {
    for (const call of [
      ...Object.values(apiClient.auth),
      ...Object.values(apiClient.pages),
      ...Object.values(apiClient.rbac),
    ]) {
      call.mockReset();
    }
    vi.mocked(goToAddress).mockReset();
  });

  // AC2 — a valid code signs the Owner in and leaves the address bar
  it('exchanges the code once, takes it out of the address, and shows who is signed in', async () => {
    apiClient.auth.exchange.mockResolvedValue({
      outcome: 'success',
      data: undefined,
    });
    apiClient.auth.getSession.mockResolvedValue({
      outcome: 'success',
      data: demoSession,
    });

    openAdminAt('/admin/?code=one-time&tab=menu');

    // AC1 — the restaurant's name, the email and "Sign out"
    expect(
      await screen.findByRole('heading', { name: 'Demo Restaurant' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Signed in as owner@demo.localhost'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Sign out' }),
    ).toBeInTheDocument();
    // Rendered in StrictMode, which runs effects twice in development.
    expect(apiClient.auth.exchange).toHaveBeenCalledTimes(1);
    expect(apiClient.auth.exchange).toHaveBeenCalledWith({ code: 'one-time' });
    expect(window.location.pathname).toBe('/admin/');
    expect(window.location.search).toBe('?tab=menu');
    expect(document.title).toBe('Restaurant admin');
  });

  // AC8 — "Menu" opens the restaurant's home page, its address from the links
  it('leads to the restaurant’s menus, at the address the links give', async () => {
    apiClient.auth.getSession.mockResolvedValue({
      outcome: 'success',
      data: demoSession,
    });

    openAdminAt('/admin/');

    expect(await screen.findByRole('link', { name: 'Menu' })).toHaveAttribute(
      'href',
      'http://demo.menulabs.localhost:4300/',
    );
  });

  it('offers no "Menu" while the links give no home page', async () => {
    apiClient.pages.getLinks.mockResolvedValue({
      outcome: 'success',
      // The API leaves the block out, as on an address that names no restaurant.
      data: { partner: demoLinks.partner },
    });
    apiClient.auth.getSession.mockResolvedValue({
      outcome: 'success',
      data: demoSession,
    });

    openAdminAt('/admin/');

    expect(
      await screen.findByRole('heading', { name: 'Demo Restaurant' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(apiClient.pages.getLinks).toHaveBeenCalled());
    expect(screen.queryByRole('link', { name: 'Menu' })).toBeNull();
  });

  // AC3 — no sign-in here: through the partner's SSO endpoint
  it.each([[401], [403]])(
    'goes to sign in through the SSO endpoint when the session answers %s',
    async (statusCode) => {
      apiClient.auth.getSession.mockResolvedValue({
        outcome: 'error',
        statusCode,
        message: statusCode === 401 ? 'unauthorized' : 'forbidden',
      });

      openAdminAt('/admin/');

      await vi.waitFor(() =>
        expect(goToAddress).toHaveBeenCalledWith(signInUrl),
      );
      expect(apiClient.auth.exchange).not.toHaveBeenCalled();
      expect(screen.getByText('Loading…')).toBeInTheDocument();
    },
  );

  // AC3 — a code used, expired or another restaurant's: a fresh one through SSO
  it('goes to sign in when the code is refused, and drops the code', async () => {
    apiClient.auth.exchange.mockResolvedValue({
      outcome: 'error',
      statusCode: 401,
      message: 'invalidCode',
    });

    openAdminAt('/admin/?code=used-already');

    await vi.waitFor(() => expect(goToAddress).toHaveBeenCalledWith(signInUrl));
    expect(apiClient.auth.getSession).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
  });

  it('shows "Loading…" until the session answers', async () => {
    apiClient.auth.getSession.mockReturnValue(new Promise(() => undefined));

    openAdminAt('/admin/');

    expect(await screen.findByText('Loading…')).toBeInTheDocument();
  });

  it('says something went wrong when no answer comes, and tries again', async () => {
    apiClient.auth.getSession
      .mockResolvedValueOnce({ outcome: 'networkFailure' })
      .mockResolvedValueOnce({ outcome: 'success', data: demoSession });
    const user = userEvent.setup();

    openAdminAt('/admin/');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    expect(goToAddress).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { name: 'Demo Restaurant' }),
    ).toBeInTheDocument();
  });

  it('says something went wrong when the sign-in address cannot be had', async () => {
    apiClient.auth.getSession.mockResolvedValue({
      outcome: 'error',
      statusCode: 401,
      message: 'unauthorized',
    });
    apiClient.pages.getLinks.mockResolvedValue({
      outcome: 'networkFailure',
    });

    openAdminAt('/admin/');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    expect(goToAddress).not.toHaveBeenCalled();
  });

  // AC3 — links with no restaurant block name no restaurant to sign in to
  it('says something went wrong when the links name no restaurant', async () => {
    apiClient.auth.getSession.mockResolvedValue({
      outcome: 'error',
      statusCode: 401,
      message: 'unauthorized',
    });
    apiClient.pages.getLinks.mockResolvedValue({
      outcome: 'success',
      data: { partner: demoLinks.partner },
    });

    openAdminAt('/admin/');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    expect(goToAddress).not.toHaveBeenCalled();
  });

  it('does not go to sign in when the exchange gets no answer', async () => {
    apiClient.auth.exchange.mockResolvedValue({ outcome: 'networkFailure' });

    openAdminAt('/admin/?code=one-time');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(goToAddress).not.toHaveBeenCalled();
  });

  it('stops instead of going round again when the cookies of a good code did not stay', async () => {
    apiClient.auth.exchange.mockResolvedValue({
      outcome: 'success',
      data: undefined,
    });
    apiClient.auth.getSession.mockResolvedValue({
      outcome: 'error',
      statusCode: 401,
      message: 'unauthorized',
    });

    openAdminAt('/admin/?code=one-time');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong, try again',
    );
    expect(goToAddress).not.toHaveBeenCalled();
  });

  // AC5 — the screen speaks the admin's language
  it('is in Armenian when no language is remembered', async () => {
    rememberedLanguage(undefined);
    apiClient.auth.getSession.mockResolvedValue({
      outcome: 'success',
      data: demoSession,
    });

    openAdminAt('/admin/');

    expect(
      await screen.findByRole('button', { name: 'Ելք' }),
    ).toBeInTheDocument();
  });

  describe('Who may open a page', () => {
    function signedInWith(actions: string[]) {
      apiClient.auth.getSession.mockResolvedValue({
        outcome: 'success',
        data: demoSession,
      });
      apiClient.rbac.getAllowedActions.mockResolvedValue({
        outcome: 'success',
        data: { actions },
      });
    }

    // AC6 — the Owner and the Admin see "Tables" beside "Menu", and it opens the page
    it('links "Tables" for those allowed the list of tables, and opens it', async () => {
      signedInWith(ownerActions);

      openAdminAt('/admin/');

      const tablesLink = await screen.findByRole('link', { name: 'Tables' });
      expect(tablesLink).toHaveAttribute('href', '/admin/tables');
      await userEvent.setup().click(tablesLink);

      expect(
        await screen.findByRole('heading', { name: 'Tables' }),
      ).toBeInTheDocument();
      expect(window.location.pathname).toBe('/admin/tables');
      expect(screen.getByRole('link', { name: 'Tables' })).toHaveAttribute(
        'aria-current',
        'page',
      );
      expect(document.title).toBe('Tables');
    });

    // AC6 — a Cook or an Accountant: no link
    it('has no "Tables" link for those not allowed it', async () => {
      signedInWith(cookActions);

      openAdminAt('/admin/');

      expect(
        await screen.findByRole('heading', { name: 'Demo Restaurant' }),
      ).toBeInTheDocument();
      expect(
        await screen.findByRole('link', { name: 'Menu' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Tables' })).toBeNull();
    });

    // AC6 — opened by its address, the page is not shown
    it('says the page is not available, with the way home, to those not allowed it', async () => {
      signedInWith(cookActions);

      openAdminAt('/admin/tables');

      expect(
        await screen.findByRole('heading', {
          name: 'This page is not available to you',
        }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Tables' })).toBeNull();

      await userEvent
        .setup()
        .click(screen.getByRole('link', { name: 'To the home page' }));

      expect(
        await screen.findByRole('heading', { name: 'Demo Restaurant' }),
      ).toBeInTheDocument();
      expect(window.location.pathname).toBe('/admin');
    });

    // ML-0030 AC5 — a Cook or an Accountant opening the print page by its address
    it('says the print page is not available to those not allowed "Tables"', async () => {
      signedInWith(cookActions);

      openAdminAt('/admin/tables/print?area=hall');

      expect(
        await screen.findByRole('heading', {
          name: 'This page is not available to you',
        }),
      ).toBeInTheDocument();
      expect(apiClient.staff.spots.cards).not.toHaveBeenCalled();
    });

    it('opens the page by its address for those allowed it', async () => {
      signedInWith(ownerActions);

      openAdminAt('/admin/tables');

      expect(
        await screen.findByRole('heading', { name: 'Tables' }),
      ).toBeInTheDocument();
    });

    it('asks what the person may do once, even in StrictMode', async () => {
      signedInWith(ownerActions);

      openAdminAt('/admin/');

      expect(
        await screen.findByRole('heading', { name: 'Demo Restaurant' }),
      ).toBeInTheDocument();
      expect(apiClient.rbac.getAllowedActions).toHaveBeenCalledTimes(1);
    });

    it('goes home from an address the admin does not have', async () => {
      signedInWith(ownerActions);

      openAdminAt('/admin/no-such-page');

      expect(
        await screen.findByRole('heading', { name: 'Demo Restaurant' }),
      ).toBeInTheDocument();
      expect(window.location.pathname).toBe('/admin');
    });

    it('says something went wrong when what the person may do cannot be had, and asks again', async () => {
      apiClient.auth.getSession.mockResolvedValue({
        outcome: 'success',
        data: demoSession,
      });
      apiClient.rbac.getAllowedActions
        .mockResolvedValueOnce({ outcome: 'networkFailure' })
        .mockResolvedValueOnce({
          outcome: 'success',
          data: { actions: ownerActions },
        });

      openAdminAt('/admin/tables');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Something went wrong, try again',
      );
      await userEvent
        .setup()
        .click(screen.getByRole('button', { name: 'Try again' }));

      expect(
        await screen.findByRole('heading', { name: 'Tables' }),
      ).toBeInTheDocument();
    });
  });

  describe('Sign out', () => {
    async function openSignedIn() {
      apiClient.auth.getSession.mockResolvedValue({
        outcome: 'success',
        data: demoSession,
      });
      openAdminAt('/admin/');
      return screen.findByRole('button', { name: 'Sign out' });
    }

    // AC4 — signed out everywhere, this browser lands on the partner's sign-in page
    it('signs out, then goes to sign in through the SSO endpoint', async () => {
      apiClient.auth.signOut.mockResolvedValue({
        outcome: 'success',
        data: undefined,
      });
      const signOutButton = await openSignedIn();

      await userEvent.setup().click(signOutButton);

      expect(apiClient.auth.signOut).toHaveBeenCalledTimes(1);
      await vi.waitFor(() =>
        expect(goToAddress).toHaveBeenCalledWith(signInUrl),
      );
      expect(screen.getByText('Loading…')).toBeInTheDocument();
    });

    // AC4 — the other browser: its sign-in already ended
    it('goes to sign in when the sign-in had already ended (401)', async () => {
      apiClient.auth.signOut.mockResolvedValue({
        outcome: 'error',
        statusCode: 401,
        message: 'unauthorized',
      });
      const signOutButton = await openSignedIn();

      await userEvent.setup().click(signOutButton);

      await vi.waitFor(() =>
        expect(goToAddress).toHaveBeenCalledWith(signInUrl),
      );
    });

    it('says something went wrong when no answer comes, and stays', async () => {
      apiClient.auth.signOut.mockResolvedValue({ outcome: 'networkFailure' });
      const signOutButton = await openSignedIn();

      await userEvent.setup().click(signOutButton);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Something went wrong, try again',
      );
      expect(goToAddress).not.toHaveBeenCalled();
    });
  });
});
