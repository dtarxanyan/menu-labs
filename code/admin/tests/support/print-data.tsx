import type { StaffSpotCardsData } from '@menu-labs/shared/api';
import { MemoryRouter, Route, Routes } from 'react-router';
import { PrintPage } from '@/tables/print/print-page';
import { FakeApiClientProvider, type FakeApiClient } from './fake-api-client';
import { renderInAdmin } from './render-in-admin';
import { spotsList } from './tables-data';

// The cards of the "Tables" data (ML-0029): "Hall" holds 1, 2 and 10; 11 and 12 have no
// area. Demo Restaurant's language is Armenian (ML-0030).

const link = (number: number) =>
  `http://demo.menulabs.localhost:4300/?table=demo${String(number).padStart(2, '0')}`;

export const demoCards: StaffSpotCardsData = {
  restaurant: { name: 'Demo Restaurant', language: 'hy' },
  cards: [
    { id: 's1', number: 1, areaId: 'hall', link: link(1) },
    { id: 's2', number: 2, areaId: 'hall', link: link(2) },
    { id: 's10', number: 10, areaId: 'hall', link: link(10) },
    { id: 's11', number: 11, areaId: null, link: link(11) },
    { id: 's12', number: 12, areaId: null, link: link(12) },
  ],
};

/** `count` tables, numbered from 1, all in "Hall". */
export function cardsInHall(count: number): StaffSpotCardsData {
  return {
    restaurant: demoCards.restaurant,
    cards: Array.from({ length: count }, (_unused, index) => ({
      id: `hall-${index + 1}`,
      number: index + 1,
      areaId: 'hall',
      link: link(index + 1),
    })),
  };
}

export function answerPrintReads(
  apiClient: FakeApiClient,
  cards: StaffSpotCardsData = demoCards,
) {
  apiClient.staff.spots.cards.mockResolvedValue({
    outcome: 'success',
    data: cards,
  });
  apiClient.staff.spots.list.mockResolvedValue({
    outcome: 'success',
    data: spotsList,
  });
}

/** The print page at `/tables/print` with its query, and "Tables" to go back to. */
export function openPrintPage(apiClient: FakeApiClient, query = '') {
  return renderInAdmin(
    <FakeApiClientProvider apiClient={apiClient}>
      <MemoryRouter initialEntries={[`/tables/print${query}`]}>
        <Routes>
          <Route path="/tables/print" element={<PrintPage />} />
          <Route path="/tables" element={<h1>Tables</h1>} />
        </Routes>
      </MemoryRouter>
    </FakeApiClientProvider>,
  );
}
