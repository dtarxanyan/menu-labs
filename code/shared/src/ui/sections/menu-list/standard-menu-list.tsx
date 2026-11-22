import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import type { MenuListProps } from '@menu-labs/shared/ui/sections/menu-list/menu-list';

export function StandardMenuList({
  menus,
  emptyText,
  after,
  arrange,
}: MenuListProps) {
  if (menus.length === 0) {
    return (
      <div className="mt-6 grid gap-4">
        <p className="text-muted-foreground">{emptyText}</p>
        {after}
      </div>
    );
  }
  const cards = menus.map((menu) => {
    const link = (
      <a
        href={menu.address}
        className={`flex items-center justify-between gap-3 px-[18px] py-[18px] text-lg font-semibold transition-colors hover:bg-muted ${menu.after ? '' : 'rounded-xl border'}`}
      >
        <span className="min-w-0">
          {menu.name}
          {menu.badges}
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
      </a>
    );
    return {
      address: menu.address,
      // With something closing it, the link and that share one card.
      card: menu.after ? (
        <div className="overflow-hidden rounded-xl border bg-background">
          {link}
          {menu.after}
        </div>
      ) : (
        link
      ),
    };
  });
  return (
    <nav className="mt-4 grid gap-2.5">
      {arrange ? (
        <div className="grid gap-2.5">{arrange(cards)}</div>
      ) : (
        cards.map(({ address, card }) => (
          <Fragment key={address}>{card}</Fragment>
        ))
      )}
      {after}
    </nav>
  );
}
