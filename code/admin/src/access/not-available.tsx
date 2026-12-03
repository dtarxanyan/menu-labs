import { Button } from '@menu-labs/shared/ui/components/button';
import { Link } from 'react-router';
import { useTranslations } from 'use-intl';

/** What a person sees on a page they may not open, with the way home. */
export function NotAvailable() {
  const translate = useTranslations('common');
  return (
    <div className="flex flex-col items-start gap-6">
      <h1 className="text-2xl font-semibold">
        {translate('notAvailable.title')}
      </h1>
      <Button asChild className="h-11">
        <Link to="/">{translate('notAvailable.toHome')}</Link>
      </Button>
    </div>
  );
}
