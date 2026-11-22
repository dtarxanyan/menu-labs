import type { Metadata } from 'next';
import { cache } from 'react';
import { serverApiClient } from '@/api/server-api-client';
import {
  landingVariants,
  shownLandingVariant,
} from '@/landings/landing-variants';
import { loadPartnerLinks } from '@/landings/load-partner-links';
import { restaurantParameter } from '@/sign-in/restaurant-parameter';

// Once per request: the title and the page read the same links (react-dev.md, Next.js
// Server Rendering).
const loadPartnerLinksOnce = cache(async () =>
  loadPartnerLinks(await serverApiClient()),
);

/** The partner's own name on the tab (SPEC-0002, FR34). */
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await loadPartnerLinksOnce()).name };
}

/** The partner's landing page, at the root of its domain (SPEC-0002, FR34; ADR-0030). */
export default async function PartnerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const partner = await loadPartnerLinksOnce();
  const restaurantAddress = (await searchParams)[restaurantParameter];
  const Landing = landingVariants[shownLandingVariant];
  return (
    <Landing
      partnerName={partner.name}
      restaurantAddress={
        typeof restaurantAddress === 'string' ? restaurantAddress : undefined
      }
    />
  );
}
