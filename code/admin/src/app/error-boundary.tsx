import { Button } from '@menu-labs/shared/ui/components/button';
import { Component, Fragment, type ReactNode } from 'react';
import { useTranslations } from 'use-intl';

type ErrorBoundaryState = { hasFailed: boolean; attempt: number };

/**
 * The one error boundary, at the root of the admin (react-dev.md, Error Handling): a bug
 * while rendering, or settings that cannot work, shows the error page instead of a
 * blank one. React's own error boundaries are classes; there is no hook for it.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasFailed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasFailed: true };
  }

  private readonly tryAgain = () => {
    // A new key mounts the app afresh, so it loads its settings again.
    this.setState(({ attempt }) => ({
      hasFailed: false,
      attempt: attempt + 1,
    }));
  };

  override render() {
    if (this.state.hasFailed) {
      return <ErrorPage onTryAgain={this.tryAgain} />;
    }
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}

function ErrorPage({ onTryAgain }: { onTryAgain: () => void }) {
  const translate = useTranslations('common.errorPage');
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 p-8 text-center">
      <h1 className="text-xl font-semibold">{translate('title')}</h1>
      <Button onClick={onTryAgain}>{translate('tryAgain')}</Button>
    </main>
  );
}
