import type {
  ApiResult,
  StaffArea,
  StaffSpot,
  StaffSpotsData,
} from '@menu-labs/shared/api';
import { Button } from '@menu-labs/shared/ui/components/button';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslations } from 'use-intl';
import { failureText, type ApiFailure } from '@/forms/form-errors';
import { useApiClient } from '@/api/api-client-context';
import { downloadQrCode } from '@/tables/print/download-qr-code';
import { printPageAddress } from '@/tables/print/print-page';
import { ActionsMenu, type Action } from './actions-menu';
import { otherPlaces } from './area-field';
import { AreaCard } from './area-card';
import { SpotMenu } from './spot-menu';
import { SpotRow } from './spot-row';
import { TablesDialogs, type TablesDialog } from './tables-dialogs';
import { useTables } from './use-tables';

// Answers meaning someone else changed the list meanwhile: it is read again, so the
// person sees what is there now (ML-0029, Flow 5).
const changedMeanwhileStatuses = [404, 409];

/**
 * The restaurant's areas, in the order they were made, each with its tables by number,
 * then the tables with no area — the order the API answers in (SPEC-0003, FR11, FR12).
 */
export function TablesPage() {
  const translate = useTranslations('tables');
  const translateCommon = useTranslations('common');
  const { tables, reload, tryAgain } = useTables();
  const apiClient = useApiClient();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<TablesDialog | null>(null);
  // A confirmed one-press action that failed: its confirmation has closed, so the error
  // shows above the list.
  const [actionError, setActionError] = useState<string>();

  const pageTitle = translate('pageTitle');
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  function openDialog(next: TablesDialog) {
    setActionError(undefined);
    setDialog(next);
  }

  // Every save is followed by reading the list again (ML-0029, decision 3).
  function afterSave() {
    setDialog(null);
    void reload();
  }

  function afterFailure(failure: ApiFailure) {
    if (
      failure.outcome === 'error' &&
      changedMeanwhileStatuses.includes(failure.statusCode)
    ) {
      void reload();
    }
  }

  /** A confirmed action: the confirmation closes at once, so it is never sent twice. */
  async function sendConfirmed(send: () => Promise<ApiResult<unknown>>) {
    setDialog(null);
    const result = await send();
    if (result.outcome !== 'success') {
      setActionError(
        failureText(result, (key) =>
          translateCommon.has(key) ? translateCommon(key) : undefined,
        ),
      );
    }
    void reload();
  }

  /** The table's code alone, as `table-<number>.svg` (SPEC-0003, FR16). */
  async function downloadSpotQrCode(spot: StaffSpot) {
    setActionError(undefined);
    const result = await apiClient.staff.spots.cards();
    const card =
      result.outcome === 'success'
        ? result.data.cards.find((candidate) => candidate.id === spot.id)
        : undefined;
    if (result.outcome !== 'success' || !card) {
      setActionError(
        result.outcome === 'success'
          ? translateCommon('formErrors.somethingWentWrong')
          : failureText(result, (key) =>
              translateCommon.has(key) ? translateCommon(key) : undefined,
            ),
      );
      void reload();
      return;
    }
    downloadQrCode(card, translate('tableName', { number: spot.number }));
  }

  function areaActions(area: StaffArea): Action[] {
    return [
      {
        label: translate('addTablesHere'),
        onSelect: () => openDialog({ kind: 'addSpots', areaId: area.id }),
      },
      // An area with no tables has nothing to print (ML-0030, assumption in 2-report.md).
      ...(area.spots.length > 0
        ? [
            {
              label: translate('printCards'),
              onSelect: () =>
                void navigate(
                  printPageAddress({ kind: 'area', areaId: area.id }),
                ),
            },
          ]
        : []),
      {
        label: translate('rename'),
        onSelect: () => openDialog({ kind: 'renameArea', area }),
      },
      {
        label: translate('setAreaMenu'),
        onSelect: () => openDialog({ kind: 'areaMenu', area }),
      },
      {
        label: translate('deleteArea'),
        destructive: true,
        onSelect: () =>
          openDialog({
            kind: area.spots.length === 0 ? 'deleteEmptyArea' : 'deleteArea',
            area,
          }),
      },
    ];
  }

  function spotActions(
    areas: StaffArea[],
    spot: StaffSpot,
    areaId: string | null,
  ): Action[] {
    const canMove = otherPlaces(areas, areaId, translate('noArea')).length > 0;
    return [
      {
        label: translate('setSpotMenu'),
        onSelect: () => openDialog({ kind: 'spotMenu', spot }),
      },
      {
        label: translate('printCard'),
        onSelect: () =>
          void navigate(printPageAddress({ kind: 'table', spotId: spot.id })),
      },
      {
        label: translate('downloadQrCode'),
        onSelect: () => void downloadSpotQrCode(spot),
      },
      // A table with no area, in a restaurant with no areas, has nowhere to go.
      ...(canMove
        ? [
            {
              label: translate('move'),
              onSelect: () => openDialog({ kind: 'moveSpot', spot, areaId }),
            },
          ]
        : []),
      {
        label: translate('deleteSpot'),
        destructive: true,
        onSelect: () => openDialog({ kind: 'deleteSpot', spot }),
      },
    ];
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-auto text-2xl font-semibold">{pageTitle}</h1>
        {tables.status === 'loaded' && (
          <div className="flex flex-wrap gap-2 max-sm:w-full">
            {/* Nothing to print while there are no tables (SPEC-0003, FR14). */}
            {hasSpots(tables.data.list) && (
              <Button
                asChild
                variant="outline"
                className="h-11 max-sm:flex-1 sm:h-9"
              >
                <Link to={printPageAddress({ kind: 'all' })}>
                  {translate('printAll')}
                </Link>
              </Button>
            )}
            <Button
              variant="outline"
              className="h-11 max-sm:flex-1 sm:h-9"
              onClick={() => openDialog({ kind: 'createArea' })}
            >
              {translate('addArea')}
            </Button>
            <Button
              className="h-11 max-sm:flex-1 sm:h-9"
              onClick={() => openDialog({ kind: 'addSpots', areaId: null })}
            >
              {translate('addTables')}
            </Button>
          </div>
        )}
      </div>
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      {tables.status === 'loading' && <p>{translateCommon('loading')}</p>}
      {tables.status === 'failed' && (
        <div className="flex flex-col items-start gap-4">
          <p role="alert" className="text-sm text-destructive">
            {translateCommon('formErrors.somethingWentWrong')}
          </p>
          <Button onClick={() => void tryAgain()}>
            {translateCommon('errorPage.tryAgain')}
          </Button>
        </div>
      )}
      {tables.status === 'loaded' && (
        <>
          {tables.data.list.areas.map((area) => (
            <AreaCard
              key={area.id}
              name={area.name}
              spotCount={area.spots.length}
              actions={
                <ActionsMenu
                  label={translate('actions', { name: area.name })}
                  actions={areaActions(area)}
                />
              }
              menu={
                <SpotMenu
                  menu={area.menu}
                  fromArea={false}
                  fallback={{ opens: 'home' }}
                  restaurantMenus={tables.data.restaurantMenus}
                  homeUrl={tables.data.homeUrl}
                />
              }
            >
              {area.spots.map((spot) => (
                <SpotRow
                  key={spot.id}
                  spot={spot}
                  area={area}
                  restaurantMenus={tables.data.restaurantMenus}
                  homeUrl={tables.data.homeUrl}
                  actions={
                    <ActionsMenu
                      label={translate('actions', {
                        name: translate('tableName', { number: spot.number }),
                      })}
                      actions={spotActions(
                        tables.data.list.areas,
                        spot,
                        area.id,
                      )}
                    />
                  }
                />
              ))}
            </AreaCard>
          ))}
          {tables.data.list.spotsWithoutArea.length > 0 && (
            <AreaCard
              name={translate('noArea')}
              spotCount={tables.data.list.spotsWithoutArea.length}
            >
              {tables.data.list.spotsWithoutArea.map((spot) => (
                <SpotRow
                  key={spot.id}
                  spot={spot}
                  area={null}
                  restaurantMenus={tables.data.restaurantMenus}
                  homeUrl={tables.data.homeUrl}
                  actions={
                    <ActionsMenu
                      label={translate('actions', {
                        name: translate('tableName', { number: spot.number }),
                      })}
                      actions={spotActions(tables.data.list.areas, spot, null)}
                    />
                  }
                />
              ))}
            </AreaCard>
          )}
          <TablesDialogs
            dialog={dialog}
            data={tables.data}
            onNextStep={setDialog}
            onClose={() => setDialog(null)}
            onSaved={afterSave}
            onFailed={afterFailure}
            onReload={() => void reload()}
            onConfirmed={(send) => void sendConfirmed(send)}
            onSpotsNotAdded={(areaName) =>
              setActionError(translate('spotsNotAdded', { name: areaName }))
            }
          />
        </>
      )}
    </div>
  );
}

function hasSpots(list: StaffSpotsData): boolean {
  return (
    list.spotsWithoutArea.length > 0 ||
    list.areas.some((area) => area.spots.length > 0)
  );
}
