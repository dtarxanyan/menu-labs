import { Button } from '@menu-labs/shared/ui/components/button';
import { useEffect } from 'react';
import { useTranslations } from 'use-intl';
import { useAdminSession } from './use-admin-session';
import { useMenuAddress } from './use-menu-address';

/**
 * The admin's one screen: who is signed in, at which restaurant (SPEC-0001, FR14), and the
 * way to its menus (SPEC-0002, FR36).
 */
export function HomeScreen() {
  const translate = useTranslations('home');
  const translateCommon = useTranslations('common');
  const { adminSession, tryAgain, signOut } = useAdminSession();
  const menuAddress = useMenuAddress(adminSession.status === 'signedIn');

  const pageTitle = translate('pageTitle');
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  if (adminSession.status === 'failed') {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="text-sm text-destructive">
          {translateCommon('formErrors.somethingWentWrong')}
        </p>
        <Button onClick={() => void tryAgain()}>
          {translateCommon('errorPage.tryAgain')}
        </Button>
      </div>
    );
  }
  // Leaving for sign-in looks the same as loading: the browser is on its way.
  if (adminSession.status !== 'signedIn') {
    return <p>{translate('loading')}</p>;
  }
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">
        {adminSession.session.restaurant.name}
      </h1>
      <p className="text-muted-foreground">
        {translate('signedInAs', { email: adminSession.session.email })}
      </p>
      {menuAddress && (
        // The guest's pages, where the menus are edited; "To admin" there leads back.
        <Button asChild>
          <a href={menuAddress}>{translate('menu')}</a>
        </Button>
      )}
      <Button variant="outline" onClick={() => void signOut()}>
        {translate('signOut')}
      </Button>
    </div>
  );
}
