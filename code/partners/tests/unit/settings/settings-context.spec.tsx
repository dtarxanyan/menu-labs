import { render, screen } from '@testing-library/react';
import { SettingsProvider, useSettings } from '@/settings/settings-context';

function ApiAddressTemplate() {
  return <p>{useSettings().apiAddressTemplate}</p>;
}

describe('SettingsProvider', () => {
  // AC5 — client components read the settings the server passed
  it('hands the settings to the components inside it', () => {
    render(
      <SettingsProvider
        settings={{
          apiAddressTemplate: 'http://{pageHost}:3000/api',
          requestHostHeader: 'x-request-host',
        }}
      >
        <ApiAddressTemplate />
      </SettingsProvider>,
    );

    expect(screen.getByText('http://{pageHost}:3000/api')).toBeInTheDocument();
  });

  it('fails loudly when a component reads the settings outside it', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => render(<ApiAddressTemplate />)).toThrow(
      'useSettings is used outside SettingsProvider',
    );
  });
});
