import { ChevronRight } from 'lucide-react';
import type { MenuListProps } from '@menu-labs/shared/ui/sections/menu-list/menu-list';

export function StandardMenuList({ menus, emptyText, after }: MenuListProps) {
  if (menus.length === 0) {
    return (
      <div className="mt-6 grid gap-4">
        <p className="text-muted-foreground">{emptyText}</p>
        {after}
      </div>
    );
  }
  return (
    <nav className="mt-4 grid gap-2.5">
      {menus.map((menu) => (
        <a
          key={menu.address}
          href={menu.address}
          className="flex items-center justify-between gap-3 rounded-xl border px-[18px] py-[18px] text-lg font-semibold transition-colors hover:bg-muted"
        >
          <span className="min-w-0">
            {menu.name}
            {menu.badges}
          </span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
        </a>
      ))}
      {after}
    </nav>
  );
}
