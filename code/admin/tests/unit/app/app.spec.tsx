import { screen } from '@testing-library/react';
import { App } from '@/app/app';
import { useSettings } from '@/settings/settings-context';
import {
  rememberedLanguage,
  renderInAdmin,
} from '../../support/render-in-admin';

function ShowSettings() {
  return <p>{useSettings().apiAddressTemplate}</p>;
}

const localConfig = {
  API_ADDRESS_TEMPLATE: 'http://{pageHost}:3000/api',
  REQUEST_HOST_HEADER: 'x-request-host',
};

describe('App', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    rememberedLanguage('en');
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });

  it('shows nothing until the settings are loaded, then hands them on', async () => {
    let answerSettings: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise((resolve) => {
        answerSettings = resolve;
      }),
    );

    const { container } = renderInAdmin(
      <App>
        <ShowSettings />
      </App>,
    );
    expect(container).toBeEmptyDOMElement();

    answerSettings(new Response(JSON.stringify(localConfig)));
    expect(
      await screen.findByText('http://{pageHost}:3000/api'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Language' }),
    ).toBeInTheDocument();
  });

  it('shows the error page, not a half-working admin, when the settings are bad', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ REQUEST_HOST_HEADER: 'x-request-host' })),
    );

    renderInAdmin(
      <App>
        <ShowSettings />
      </App>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('http://{pageHost}:3000/api')).toBeNull();
  });
});
