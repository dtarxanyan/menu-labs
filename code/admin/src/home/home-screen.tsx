import { useEffect } from 'react';
import { useTranslations } from 'use-intl';
import { useSession } from '@/session/session-context';

/**
 * The admin's first page: who is signed in, at which restaurant (SPEC-0001, FR14). The
 * way to the menus and "Sign out" are in the header (SPEC-0002, FR36).
 */
export function HomeScreen() {
  const translate = useTranslations('home');
  const { session } = useSession();

  const pageTitle = translate('pageTitle');
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  return (
    <div className="flex flex-col items-start gap-2">
      <h1 className="text-2xl font-semibold">{session.restaurant.name}</h1>
      <p className="text-muted-foreground">
        {translate('signedInAs', { email: session.email })}
      </p>
    </div>
  );
}
