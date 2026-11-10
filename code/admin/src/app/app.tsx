import { useEffect, useState, type ReactNode } from 'react';
import { ApiClientProvider } from '@/api/api-client-context';
import { LanguageSwitcher } from '@/language/language-switcher';
import { loadSettings, type BrowserSettings } from '@/settings/settings';
import { SettingsProvider } from '@/settings/settings-context';

/**
 * Loads the settings first and renders nothing before them (react-dev.md, Settings in
 * the admin); then hands the settings and the API client to the screen.
 */
export function App({ children }: { children?: ReactNode }) {
  const [settings, setSettings] = useState<BrowserSettings>();
  const [settingsError, setSettingsError] = useState<Error>();

  useEffect(() => {
    loadSettings().then(setSettings, setSettingsError);
  }, []);

  if (settingsError) {
    // Thrown while rendering, so the error boundary around the app shows the error page.
    throw settingsError;
  }
  if (!settings) {
    return null;
  }
  return (
    <SettingsProvider settings={settings}>
      <ApiClientProvider>
        <header className="flex justify-end p-4">
          <LanguageSwitcher />
        </header>
        <main className="mx-auto w-full max-w-2xl px-4 py-8">{children}</main>
      </ApiClientProvider>
    </SettingsProvider>
  );
}
