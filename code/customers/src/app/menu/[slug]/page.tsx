import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { serverApiClient } from '@/api/server-api-client';
import { loadMenuPage } from '@/menu/load-menu-page';
import { MenuView } from '@/menu/menu-view';
import {
  menuViewCookieName,
  menuViewFromCookie,
} from '@/menu/menu-view-cookie';

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations('menu');
  return { title: translate('pageTitle') };
}

export default async function MenuPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await loadMenuPage(await serverApiClient(), slug);
  if (!page) {
    notFound();
  }
  const view = menuViewFromCookie(
    (await cookies()).get(menuViewCookieName)?.value,
  );
  return <MenuView page={page} initialView={view} />;
}
