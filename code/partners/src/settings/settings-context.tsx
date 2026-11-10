'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { BrowserSettings } from './settings';

const SettingsContext = createContext<BrowserSettings | null>(null);

/** Hands the settings the server read for this request to the client components. */
export function SettingsProvider({
  settings,
  children,
}: {
  settings: BrowserSettings;
  children: ReactNode;
}) {
  return (
    <SettingsContext.Provider value={settings}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): BrowserSettings {
  const settings = useContext(SettingsContext);
  if (!settings) {
    throw new Error('useSettings is used outside SettingsProvider');
  }
  return settings;
}
