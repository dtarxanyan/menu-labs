import type { StaffSpotsData } from '@menu-labs/shared/api';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useTables } from '@/tables/use-tables';
import {
  createFakeApiClient,
  FakeApiClientProvider,
} from '../../support/fake-api-client';
import { answerTablesReads, spotsList } from '../../support/tables-data';

const apiClient = createFakeApiClient();

function wrapper({ children }: { children: ReactNode }) {
  return (
    <FakeApiClientProvider apiClient={apiClient}>
      {children}
    </FakeApiClientProvider>
  );
}

describe('useTables', () => {
  beforeEach(() => {
    answerTablesReads(apiClient);
  });

  afterEach(() => {
    apiClient.staff.spots.list.mockReset();
    apiClient.staff.menus.list.mockReset();
    apiClient.pages.getLinks.mockReset();
  });

  it('keeps the newest read when an older one answers after it', async () => {
    const { result } = renderHook(() => useTables(), { wrapper });
    await waitFor(() => expect(result.current.tables.status).toBe('loaded'));

    const older: StaffSpotsData = { ...spotsList, spotsWithoutArea: [] };
    const newer: StaffSpotsData = { areas: [], spotsWithoutArea: [] };
    let answerOlder: (list: StaffSpotsData) => void = () => undefined;
    apiClient.staff.spots.list
      .mockReturnValueOnce(
        new Promise((resolve) => {
          answerOlder = (list) => resolve({ outcome: 'success', data: list });
        }),
      )
      .mockResolvedValueOnce({ outcome: 'success', data: newer });

    let olderRead: Promise<void> = Promise.resolve();
    await act(async () => {
      olderRead = result.current.reload();
      await result.current.reload();
    });
    await act(async () => {
      answerOlder(older);
      await olderRead;
    });

    expect(result.current.tables).toMatchObject({
      status: 'loaded',
      data: { list: newer },
    });
  });
});
