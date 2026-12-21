import { cn } from 'cn';
import { ChevronLeft } from 'lucide-react';
import type { HeaderProps } from '@menu-labs/shared/ui/sections/header/header';

export function StandardHeader({
  restaurantName,
  restaurantHomeAddress,
  currentTable,
  title,
  languageSwitcher,
  actions,
  titleTools,
}: HeaderProps) {
  return (
    <header className="pt-3">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <div className="relative flex min-w-0">
          {restaurantHomeAddress ? (
            <a
              href={restaurantHomeAddress}
              className="inline-flex min-w-0 items-center gap-1.5 text-[15px] font-semibold"
            >
              <ChevronLeft
                aria-hidden="true"
                className="size-[18px] shrink-0"
              />
              <span className="truncate">{restaurantName}</span>
            </a>
          ) : (
            <span className="min-w-0 truncate text-[15px] font-semibold">
              {restaurantName}
            </span>
          )}
          {/* Out of the flow, in the room the row's height leaves below the name: neither
              the name nor the page moves when the table arrives. */}
          {currentTable && (
            <div
              className={cn(
                'absolute top-full text-xs leading-none whitespace-nowrap text-muted-foreground',
                // Under the name, not under the arrow before it.
                restaurantHomeAddress ? 'left-6' : 'left-0',
              )}
            >
              {currentTable}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {actions}
          {languageSwitcher}
        </div>
      </div>
      {title && (
        <div className="mt-4 mb-2 flex items-start justify-between gap-3">
          <h1 className="min-w-0 text-[30px] leading-tight font-bold tracking-tight text-balance">
            {title}
          </h1>
          {titleTools}
        </div>
      )}
    </header>
  );
}
