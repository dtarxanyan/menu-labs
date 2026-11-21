import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { serverApiClient } from '@/api/server-api-client';
import { EditModeHost } from '@/editing/edit-mode-host';
import { loadMenuPage } from '@/menu/load-menu-page';
import { MenuView } from '@/menu/menu-view';
import {
  menuViewCookieName,
  menuViewFromCookie,
} from '@/menu/menu-view-cookie';

// Once per request: the title and the page read the same menu (react-dev.md, Next.js
// Server Rendering).
const loadMenuPageOnce = cache(async (slug: string) =>
  loadMenuPage(await serverApiClient(), slug),
);

type MenuPageProps = { params: Promise<{ slug: string }> };

/** The menu's own name on the tab, so two menus open side by side are told apart. */
export async function generateMetadata({
  params,
}: MenuPageProps): Promise<Metadata> {
  const page = await loadMenuPageOnce((await params).slug);
  return page ? { title: page.menu.menu.name } : {};
}

export default async function MenuPage({ params }: MenuPageProps) {
  const page = await loadMenuPageOnce((await params).slug);
  if (!page) {
    notFound();
  }
  const view = menuViewFromCookie(
    (await cookies()).get(menuViewCookieName)?.value,
  );
  return (
    <EditModeHost page={{ kind: 'menu', slug: page.menu.menu.slug }}>
      <MenuView page={page} initialView={view} />
    </EditModeHost>
  );
}
