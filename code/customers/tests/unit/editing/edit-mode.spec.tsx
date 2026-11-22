import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditMode } from '@/editing/edit-mode';
import { goToAddress } from '@/editing/go-to-address';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));

const links = {
  partner: { name: '', homeUrl: '', signUpUrl: '', signInUrl: '' },
  restaurant: {
    homeUrl: 'http://demo.menulabs.localhost:4300/',
    adminUrl: 'http://demo.menulabs.localhost:4400/admin',
    signInUrl:
      'http://menulabs.localhost:3000/api/auth/sso?restaurant=demo.menulabs.localhost',
  },
};

function renderEditMode(menuAnswer: unknown, onDone = vi.fn()) {
  const fake = fakeApiClient();
  fake.staff.menus.find.mockResolvedValue(menuAnswer);
  fake.pages.getLinks.mockResolvedValue(succeeded(links));
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <EditMode
        page={{ kind: 'menu', slug: 'main' }}
        allowed={new Set(['staffDish.hide'])}
        onDone={onDone}
      />
    </WithApiClient>,
    'en',
  );
  return fake;
}

describe('EditMode', () => {
  afterEach(() => {
    vi.mocked(goToAddress).mockReset();
  });

  // AC2 — "To admin" and "Done" on the edit bar
  it('reads the staff menu and shows it under the edit bar', async () => {
    const onDone = vi.fn();
    const fake = renderEditMode(succeeded(staffMenu()), onDone);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Main menu' }),
    ).toBeInTheDocument();
    expect(fake.staff.menus.find).toHaveBeenCalledWith('main');
    expect(
      await screen.findByRole('link', { name: 'To admin' }),
    ).toHaveAttribute('href', 'http://demo.menulabs.localhost:4400/admin');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Done' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('shows what a guest does not see, veiled and marked, the dish itself readable', async () => {
    const { container } = (() => {
      renderEditMode(succeeded(staffMenu()));
      return { container: document.body };
    })();

    expect(
      await screen.findByText('Outside its time · 08:00–12:00'),
    ).toBeInTheDocument();
    const water = screen
      .getByRole('heading', { level: 3, name: 'Mineral water' })
      .closest('article') as HTMLElement;
    expect(within(water).getByText('Hidden from guests')).toBeInTheDocument();
    // Every dish a staff member may edit is there, the hidden one too.
    expect(
      within(container)
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(['Omelette', 'Mineral water', 'Tan']);
    expect(within(container).getByText('No photo')).toBeInTheDocument();
  });

  it('offers to try again when the staff menu cannot be read', async () => {
    const fake = renderEditMode(failed(500));

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Try again' }));

    expect(fake.staff.menus.find).toHaveBeenCalledTimes(2);
  });

  // AC7 — the sign-in has ended
  it('sends the person to sign in when the staff menu answers 401', async () => {
    renderEditMode(failed(401));

    await screen.findByRole('button', { name: 'Try again' });
    expect(goToAddress).toHaveBeenCalledWith(links.restaurant.signInUrl);
  });
});
