import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  rememberedLanguage,
  renderInAdmin,
} from '../../support/render-in-admin';

let failuresLeft = 0;

function FailsAtFirst() {
  if (failuresLeft > 0) {
    failuresLeft -= 1;
    throw new Error('a bug while rendering');
  }
  return <p>The screen</p>;
}

describe('the error boundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rememberedLanguage(undefined);
  });

  it('shows the error page in the admin’s language instead of a blank page', () => {
    rememberedLanguage('ru');
    failuresLeft = Number.POSITIVE_INFINITY;

    renderInAdmin(<FailsAtFirst />);

    expect(
      screen.getByRole('heading', { name: 'Что-то пошло не так' }),
    ).toBeInTheDocument();
  });

  it('mounts the screen afresh on "Try again"', async () => {
    rememberedLanguage('en');
    // React renders a failing component twice before it gives up on it.
    failuresLeft = 2;
    renderInAdmin(<FailsAtFirst />);

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByText('The screen')).toBeInTheDocument();
  });
});
