import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorPage from '@/app/error';
import { renderWithTexts } from '../../support/render-with-texts';

describe('the error page', () => {
  it('says something went wrong, in the page language', () => {
    renderWithTexts(<ErrorPage reset={vi.fn()} />, 'ru');

    expect(
      screen.getByRole('heading', { name: 'Что-то пошло не так' }),
    ).toBeInTheDocument();
  });

  it('tries the page again', async () => {
    const tryAgain = vi.fn();
    renderWithTexts(<ErrorPage reset={tryAgain} />, 'en');

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Try again' }));

    expect(tryAgain).toHaveBeenCalledTimes(1);
  });
});
