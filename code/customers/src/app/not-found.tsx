import type { Metadata } from 'next';
import { serverApiClient } from '@/api/server-api-client';
import { loadPartnerHomeAddress } from '@/not-found/load-partner-home-address';
import { UnpublishedPageForStaff } from '@/editing/unpublished-page-for-staff';
import { NotFoundView } from '@/not-found/not-found-view';

export const metadata: Metadata = { title: '404' };

/**
 * Every 404 of the app — Next answers it with HTTP 404 (SPEC-0002, FR16, FR33). Staff, asked
 * in the browser, see an unpublished page instead (ML-0019).
 */
export default async function NotFoundPage() {
  const partnerHomeAddress = await loadPartnerHomeAddress(
    await serverApiClient(),
  );
  return (
    <UnpublishedPageForStaff>
      <NotFoundView partnerHomeAddress={partnerHomeAddress} />
    </UnpublishedPageForStaff>
  );
}
