import { Button } from '@menu-labs/shared/ui/components/button';
import { ArrowUpRight } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import { useTranslations } from 'use-intl';
import { LanguageSwitcher } from '@/language/language-switcher';

type AdminHeaderProps = {
  restaurantName: string;
  /** The restaurant's home page, where its menus are edited; null until known. */
  menuAddress: string | null;
  showTables: boolean;
  onSignOut: () => void;
};

const navigationLinkClasses =
  'inline-flex h-11 items-center gap-1 rounded-md px-3 text-sm sm:h-9';

/**
 * The admin's header on every page: the restaurant, its sections, the language and
 * "Sign out". On a phone the sections take a row of their own.
 */
export function AdminHeader({
  restaurantName,
  menuAddress,
  showTables,
  onSignOut,
}: AdminHeaderProps) {
  const translate = useTranslations('common');
  return (
    <header className="border-b print:hidden">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
        <Link to="/" className="me-auto font-semibold sm:me-0">
          {restaurantName}
        </Link>
        <nav
          aria-label={translate('header.sections')}
          className="order-last flex w-full gap-1 sm:order-none sm:w-auto sm:flex-1"
        >
          {menuAddress && (
            // The guest's pages, another app: "To admin" there leads back.
            <a
              href={menuAddress}
              className={`${navigationLinkClasses} text-muted-foreground hover:bg-accent`}
            >
              {translate('header.menu')}
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </a>
          )}
          {showTables && (
            <NavLink
              to="/tables"
              className={({ isActive }) =>
                `${navigationLinkClasses} ${
                  isActive
                    ? 'bg-muted font-medium'
                    : 'text-muted-foreground hover:bg-accent'
                }`
              }
            >
              {translate('header.tables')}
            </NavLink>
          )}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <Button variant="outline" className="h-11 sm:h-9" onClick={onSignOut}>
            {translate('header.signOut')}
          </Button>
        </div>
      </div>
    </header>
  );
}
