import { Button } from '@menu-labs/shared/ui/components/button';
import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { useTranslations } from 'use-intl';
import { tablesPageAction } from '@/access/actions';
import { LanguageSwitcher } from '@/language/language-switcher';
import { SessionProvider } from '@/session/session-context';
import { useAdminSession } from '@/session/use-admin-session';
import { useAllowedActions } from '@/session/use-allowed-actions';
import { useMenuAddress } from '@/session/use-menu-address';
import { AdminHeader } from './admin-header';

/**
 * Around every page: signs the person in (SPEC-0001, FR10, FR15), asks what they may do
 * (ADR-0022), then draws the header and the page. No page is drawn before both are known.
 */
export function AdminLayout() {
  const translate = useTranslations('common');
  const { adminSession, tryAgain, signOut } = useAdminSession();
  const signedIn = adminSession.status === 'signedIn';
  const { allowedActions, tryAgain: askAllowedActionsAgain } =
    useAllowedActions(signedIn);
  const menuAddress = useMenuAddress(signedIn);

  if (adminSession.status === 'failed' || allowedActions.status === 'failed') {
    return (
      <PageWithoutSession>
        <div className="flex flex-col items-start gap-4">
          <p role="alert" className="text-sm text-destructive">
            {translate('formErrors.somethingWentWrong')}
          </p>
          <Button
            onClick={() =>
              void (adminSession.status === 'failed'
                ? tryAgain()
                : askAllowedActionsAgain())
            }
          >
            {translate('errorPage.tryAgain')}
          </Button>
        </div>
      </PageWithoutSession>
    );
  }
  // Leaving for sign-in looks the same as loading: the browser is on its way.
  if (
    adminSession.status !== 'signedIn' ||
    allowedActions.status !== 'loaded'
  ) {
    return (
      <PageWithoutSession>
        <p>{translate('loading')}</p>
      </PageWithoutSession>
    );
  }
  return (
    <SessionProvider
      signedIn={{
        session: adminSession.session,
        allowedActions: allowedActions.actions,
      }}
    >
      <AdminHeader
        restaurantName={adminSession.session.restaurant.name}
        menuAddress={menuAddress}
        showTables={allowedActions.actions.includes(tablesPageAction)}
        onSignOut={() => void signOut()}
      />
      <main className="mx-auto w-full max-w-4xl px-4 py-6 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </SessionProvider>
  );
}

/** Before anyone is known: the language alone, so the message can be read. */
function PageWithoutSession({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="flex justify-end p-4">
        <LanguageSwitcher />
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 py-8">{children}</main>
    </>
  );
}
