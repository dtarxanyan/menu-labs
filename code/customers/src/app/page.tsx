import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { serverApiClient } from '@/api/server-api-client';
import { EditModeHost } from '@/editing/edit-mode-host';
import { HomeView } from '@/home/home-view';
import { loadHomePage } from '@/home/load-home-page';

export async function generateMetadata(): Promise<Metadata> {
  const translate = await getTranslations('home');
  return { title: translate('pageTitle') };
}

export default async function HomePage() {
  const home = await loadHomePage(await serverApiClient());
  if (!home) {
    notFound();
  }
  return (
    <EditModeHost page={{ kind: 'home' }}>
      <HomeView home={home} />
    </EditModeHost>
  );
}
