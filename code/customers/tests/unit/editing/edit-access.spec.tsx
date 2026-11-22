import { render, screen, waitFor } from '@testing-library/react';
import { canEditAnything, useEditAccess } from '@/editing/edit-access';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';

function ShowAccess() {
  const access = useEditAccess();
  return (
    <p>
      {access === undefined
        ? 'asking'
        : access === null
          ? 'nobody'
          : [...access].sort().join(' ')}
    </p>
  );
}

function renderWithAnswer(answer: unknown) {
  const fake = fakeApiClient();
  fake.rbac.getAllowedActions.mockResolvedValue(answer);
  render(
    <WithApiClient apiClient={fake.apiClient}>
      <ShowAccess />
    </WithApiClient>,
  );
  return fake;
}

describe('useEditAccess', () => {
  // AC2 — the Owner may edit
  it('gives the actions of a person who may edit here', async () => {
    renderWithAnswer(
      succeeded({
        actions: ['staffMenu.list', 'staffDish.hide', 'staffDish.show'],
      }),
    );

    await waitFor(() =>
      expect(
        screen.getByText('staffDish.hide staffDish.show staffMenu.list'),
      ).toBeInTheDocument(),
    );
  });

  // AC1 — a guest, no sign-in, a 401 or a 403: no edit mode
  it.each([
    ['a 401', failed(401)],
    ['a 403', failed(403)],
    ['no answer', { outcome: 'networkFailure' }],
    [
      'reading only',
      succeeded({ actions: ['staffMenu.list', 'auth.signOut'] }),
    ],
    ['no action', succeeded({ actions: [] })],
  ])('gives nobody for %s', async (_case, answer) => {
    renderWithAnswer(answer);

    await waitFor(() => expect(screen.getByText('nobody')).toBeInTheDocument());
  });

  it('asks once', async () => {
    const fake = renderWithAnswer(succeeded({ actions: [] }));

    await waitFor(() => expect(screen.getByText('nobody')).toBeInTheDocument());
    expect(fake.rbac.getAllowedActions).toHaveBeenCalledTimes(1);
  });
});

describe('canEditAnything', () => {
  // AC6 — a cook's show and hide are edits
  it('counts a cook’s show and hide as edits', () => {
    expect(canEditAnything(new Set(['staffMenu.list', 'staffDish.show']))).toBe(
      true,
    );
  });

  it('does not count reading the staff pages', () => {
    expect(
      canEditAnything(new Set(['staffMenu.list', 'staffDish.findTexts'])),
    ).toBe(false);
  });

  // ML-0020 document phase — deleting is not in edit mode (SPEC-0002, FR37)
  it('does not count deleting and bringing back, which edit mode does not offer', () => {
    expect(
      canEditAnything(
        new Set(['staffMenu.list', 'staffDish.delete', 'staffDish.restore']),
      ),
    ).toBe(false);
  });
});
