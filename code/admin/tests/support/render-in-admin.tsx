import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ErrorBoundary } from '@/app/error-boundary';
import { LanguageProvider } from '@/language/language-provider';

/**
 * Renders inside what `main.tsx` puts around the app: the language — read from the
 * page's cookies, as in the browser — and the error boundary.
 */
export function renderInAdmin(component: ReactElement) {
  return render(
    <LanguageProvider>
      <ErrorBoundary>{component}</ErrorBoundary>
    </LanguageProvider>,
  );
}

/** Starts the page with a language already remembered, or none. */
export function rememberedLanguage(language: string | undefined) {
  document.cookie = 'language=; Max-Age=0; Path=/';
  if (language) {
    document.cookie = `language=${language}; Path=/`;
  }
}
