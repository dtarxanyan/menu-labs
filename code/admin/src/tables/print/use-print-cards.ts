import type { StaffSpotCard, StaffSpotCardsData } from '@menu-labs/shared/api';
import { useEffect, useState } from 'react';
import { useApiClient } from '@/api/api-client-context';

/** Which cards the print page holds: one table, one area, or every table. */
export type PrintScope =
  | { kind: 'all' }
  | { kind: 'area'; areaId: string }
  | { kind: 'table'; spotId: string };

export type PrintCardsState =
  | { status: 'loading' }
  | { status: 'failed' }
  | {
      status: 'loaded';
      restaurant: StaffSpotCardsData['restaurant'];
      cards: StaffSpotCard[];
      /** The area's name for the title; null for a table, all, or an area not there. */
      areaName: string | null;
    };

/**
 * Reads every table's card and keeps those of the scope; an area's name comes from the
 * tables list, which the cards do not carry. An area or a table that is not there any
 * more gives no cards (ML-0030, assumption in 2-report.md).
 */
export function usePrintCards(scope: PrintScope): PrintCardsState {
  const apiClient = useApiClient();
  const [state, setState] = useState<PrintCardsState>({ status: 'loading' });
  // Read through plain values: a new object for the same scope reads nothing again.
  const kind = scope.kind;
  const scopeId =
    scope.kind === 'area'
      ? scope.areaId
      : scope.kind === 'table'
        ? scope.spotId
        : null;

  useEffect(() => {
    let current = true;
    void (async () => {
      const [cards, list] = await Promise.all([
        apiClient.staff.spots.cards(),
        kind === 'area' ? apiClient.staff.spots.list() : null,
      ]);
      if (!current) {
        return;
      }
      if (
        cards.outcome !== 'success' ||
        (list !== null && list.outcome !== 'success')
      ) {
        setState({ status: 'failed' });
        return;
      }
      const areaName =
        kind === 'area' && list?.outcome === 'success'
          ? (list.data.areas.find((area) => area.id === scopeId)?.name ?? null)
          : null;
      setState({
        status: 'loaded',
        restaurant: cards.data.restaurant,
        cards: cards.data.cards.filter((card) =>
          kind === 'all'
            ? true
            : kind === 'area'
              ? areaName !== null && card.areaId === scopeId
              : card.id === scopeId,
        ),
        areaName,
      });
    })();
    return () => {
      current = false;
    };
  }, [apiClient, kind, scopeId]);

  return state;
}
