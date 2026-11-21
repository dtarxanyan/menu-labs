import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditButton } from '@/editing/edit-button';
import { EditModeHost } from '@/editing/edit-mode-host';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';

const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

// Stands in for the chunk: its loading is next/dynamic's, outside these tests.
const loaderRendered = vi.hoisted(() => vi.fn());
vi.mock('@/editing/edit-mode-loader', () => ({
  EditModeLoader: (props: {
    allowed: ReadonlySet<string>;
    onDone: () => void;
  }) => {
    loaderRendered(props);
    return (
      <button type="button" onClick={props.onDone}>
        Edit mode chunk
      </button>
    );
  },
}));

function renderPage(answer: unknown) {
  const fake = fakeApiClient();
  fake.rbac.getAllowedActions.mockResolvedValue(answer);
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <EditModeHost page={{ kind: 'menu', slug: 'main' }}>
        <main>
          <h1>Main menu</h1>
          <EditButton />
        </main>
      </EditModeHost>
    </WithApiClient>,
    'en',
  );
}

describe('EditModeHost', () => {
  afterEach(() => {
    loaderRendered.mockReset();
    refresh.mockReset();
  });

  // AC1 — a guest: no "Edit", the tools never loaded
  it.each([
    ['a 401', failed(401)],
    ['a 403', failed(403)],
    ['an accountant, reading nothing here', succeeded({ actions: [] })],
  ])('keeps the guest’s page for %s', async (_case, answer) => {
    renderPage(answer);

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Main menu' }),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole('button', { name: 'Edit' }),
    ).not.toBeInTheDocument();
    expect(loaderRendered).not.toHaveBeenCalled();
  });

  // AC2 — the Owner: "Edit", then edit mode in place of the guest's page
  it('offers "Edit" to a person who may edit, and opens edit mode with their actions', async () => {
    renderPage(succeeded({ actions: ['staffMenu.list', 'staffDish.hide'] }));
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    expect(
      screen.queryByRole('heading', { name: 'Main menu' }),
    ).not.toBeInTheDocument();
    expect(loaderRendered).toHaveBeenCalledWith(
      expect.objectContaining({
        allowed: new Set(['staffMenu.list', 'staffDish.hide']),
      }),
    );
  });

  it('comes back to the guest’s page on "Done", read again from the server', async () => {
    renderPage(succeeded({ actions: ['staffDish.hide'] }));
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    await user.click(screen.getByRole('button', { name: 'Edit mode chunk' }));

    expect(
      screen.getByRole('heading', { name: 'Main menu' }),
    ).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
