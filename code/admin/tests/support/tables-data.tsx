import type { StaffMenusData, StaffSpotsData } from '@menu-labs/shared/api';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { TablesPage } from '@/tables/tables-page';
import { FakeApiClientProvider, type FakeApiClient } from './fake-api-client';
import { renderInAdmin } from './render-in-admin';

// Demo-like data for the "Tables" page's tests (ML-0029).

export const main = { id: 'main', name: 'Main', slug: 'main' };
export const bar = { id: 'bar', name: 'Bar', slug: 'bar' };
export const breakfast = {
  id: 'breakfast',
  name: 'Breakfast',
  slug: 'breakfast',
};
// Deleted: the list still names it, the restaurant's menus do not.
export const summer = { id: 'summer', name: 'Summer 2025', slug: 'summer' };
export const oldTerrace = { id: 'old', name: 'Old terrace', slug: 'old' };

// Areas made "Terrace" then "Hall"; "Hall" has tables 1, 2 and 10 — the API's order.
export const spotsList: StaffSpotsData = {
  areas: [
    { id: 'terrace', name: 'Terrace', menu: oldTerrace, spots: [] },
    {
      id: 'hall',
      name: 'Hall',
      menu: main,
      spots: [
        { id: 's1', number: 1, menu: summer, menuFrom: 'spot' },
        { id: 's2', number: 2, menu: main, menuFrom: 'area' },
        { id: 's10', number: 10, menu: breakfast, menuFrom: 'spot' },
      ],
    },
  ],
  spotsWithoutArea: [
    { id: 's11', number: 11, menu: null, menuFrom: null },
    { id: 's12', number: 12, menu: bar, menuFrom: 'spot' },
  ],
};

export function staffMenu(menu: typeof main, published: boolean) {
  return { ...menu, description: null, published, sortOrder: 1 };
}

export const restaurantMenus: StaffMenusData = {
  restaurant: { name: 'Demo Restaurant', language: 'hy', published: true },
  menus: [
    staffMenu(main, true),
    staffMenu(bar, true),
    staffMenu(breakfast, false),
  ],
  componentVariants: {} as StaffMenusData['componentVariants'],
};

export const demoLinks = {
  partner: {
    name: 'MenuLabs',
    homeUrl: 'http://menulabs.localhost:4200/',
    signUpUrl: 'http://menulabs.localhost:4200/#signup',
    signInUrl: 'http://menulabs.localhost:4200/#signin',
  },
  restaurant: {
    homeUrl: 'http://demo.menulabs.localhost:4300/',
    adminUrl: 'http://demo.menulabs.localhost:4400/admin',
    signInUrl: 'http://menulabs.localhost:3000/api/auth/sso',
  },
};

/** Answers the three reads the page makes as it opens, with the data above. */
export function answerTablesReads(apiClient: FakeApiClient) {
  apiClient.staff.spots.list.mockResolvedValue({
    outcome: 'success',
    data: spotsList,
  });
  apiClient.staff.menus.list.mockResolvedValue({
    outcome: 'success',
    data: restaurantMenus,
  });
  apiClient.pages.getLinks.mockResolvedValue({
    outcome: 'success',
    data: demoLinks,
  });
}

/** Stands in for the print page: says where the admin went (ML-0030). */
function PrintPageAddress() {
  const location = useLocation();
  return (
    <p data-testid="print-page">{`${location.pathname}${location.search}`}</p>
  );
}

export function openTablesPage(apiClient: FakeApiClient) {
  renderInAdmin(
    <FakeApiClientProvider apiClient={apiClient}>
      <MemoryRouter initialEntries={['/tables']}>
        <Routes>
          <Route path="/tables" element={<TablesPage />} />
          <Route path="/tables/print" element={<PrintPageAddress />} />
        </Routes>
      </MemoryRouter>
    </FakeApiClientProvider>,
  );
}
