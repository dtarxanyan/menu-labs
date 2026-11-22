import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MenulabsLanding } from '@/landings/menulabs/menulabs-landing';
import {
  createFakeApiClient,
  FakeApiClientProvider,
} from '../../../support/fake-api-client';
import { renderWithTexts } from '../../../support/render-with-texts';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

function renderLanding(language: 'hy' | 'en' | 'ru') {
  renderWithTexts(
    <FakeApiClientProvider apiClient={createFakeApiClient()}>
      <MenulabsLanding partnerName="MenuLabs" />
    </FakeApiClientProvider>,
    language,
  );
}

describe('the first screen', () => {
  // AC1 — the headline with its red phrase, in Armenian first
  it('says what the product is, its phrase in red', () => {
    renderLanding('hy');

    const headline = screen.getByRole('heading', { level: 1 });
    expect(headline).toHaveTextContent(
      'Մենյու, որը խոսում է 100+ լեզվով, ընդունում է պատվերներ և վաճառում ինքնուրույն',
    );
    expect(headline.querySelector('em')).toHaveTextContent(
      'խոսում է 100+ լեզվով',
    );
  });

  // AC2 — "Start free" opens the dialog on sign-up
  it('opens sign-up from "Start free"', async () => {
    renderLanding('en');

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Start free' }));

    expect(
      await screen.findByRole('dialog', { name: 'Sign up your restaurant' }),
    ).toBeInTheDocument();
  });

  it('leads "See how it works" to the AI section', () => {
    renderLanding('ru');

    expect(
      screen.getByRole('link', { name: 'Посмотреть, как работает' }),
    ).toHaveAttribute('href', '#ai');
  });
});
