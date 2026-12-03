import { StrictMode } from 'react';
import * as ReactDOM from 'react-dom/client';
import { AdminRoutes } from './app/admin-routes';
import { App } from './app/app';
import { ErrorBoundary } from './app/error-boundary';
import { LanguageProvider } from './language/language-provider';
import './styles.css';

// Proves this app reaches `shared` through the workspace package, never a relative
// path (ML-0001). A re-export, because an unused import fails `noUnusedLocals`.
export type { SharedTypeCheck } from '@menu-labs/shared';

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement,
);

root.render(
  <StrictMode>
    <LanguageProvider>
      <ErrorBoundary>
        <App>
          <AdminRoutes />
        </App>
      </ErrorBoundary>
    </LanguageProvider>
  </StrictMode>,
);
