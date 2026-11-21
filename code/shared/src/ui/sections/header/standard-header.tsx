import { ChevronLeft } from 'lucide-react';
import type { HeaderProps } from '@menu-labs/shared/ui/sections/header/header';

export function StandardHeader({
  restaurantName,
  restaurantHomeAddress,
  title,
  languageSwitcher,
  actions,
  titleTools,
}: HeaderProps) {
  return (
    <header className="pt-3">
      <div className="flex min-h-12 items-center justify-between gap-3">
        {restaurantHomeAddress ? (
          <a
            href={restaurantHomeAddress}
            className="inline-flex min-w-0 items-center gap-1.5 text-[15px] font-semibold"
          >
            <ChevronLeft aria-hidden="true" className="size-[18px] shrink-0" />
            <span className="truncate">{restaurantName}</span>
          </a>
        ) : (
          <span className="min-w-0 truncate text-[15px] font-semibold">
            {restaurantName}
          </span>
        )}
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
