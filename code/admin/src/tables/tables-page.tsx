import type { ApiResult, StaffArea, StaffSpot } from '@menu-labs/shared/api';
import { Button } from '@menu-labs/shared/ui/components/button';
import { ConfirmDialog } from '@menu-labs/shared/ui/editing/confirm-dialog';
import { useEffect, useState } from 'react';
import { useTranslations } from 'use-intl';
import { useApiClient } from '@/api/api-client-context';
import { failureText, type ApiFailure } from '@/forms/form-errors';
import { ActionsMenu, type Action } from './actions-menu';
import { AddSpotsDialog } from './add-spots-dialog';
import { noAreaValue, type AreaOption } from './area-field';
import { AreaCard } from './area-card';
import { AreaFormDialog } from './area-form-dialog';
import { DeleteAreaDialog } from './delete-area-dialog';
import { KeepMenusQuestion } from './keep-menus-question';
import { MenuDialog } from './menu-dialog';
import { scanFallback } from './menu-state';
import { MoveSpotDialog } from './move-spot-dialog';
import { moveSpotsAndDeleteArea } from './move-spots-and-delete-area';
import { SpotMenu } from './spot-menu';
import { SpotRow } from './spot-row';
import { useTables } from './use-tables';

/** The dialog open on the page, if any. */
type TablesDialog =
  | { kind: 'createArea' }
  | { kind: 'renameArea'; area: StaffArea }
  | { kind: 'areaMenu'; area: StaffArea }
  | { kind: 'deleteEmptyArea'; area: StaffArea }
  | { kind: 'deleteArea'; area: StaffArea }
  | { kind: 'deleteAreaMenus'; area: StaffArea; targetAreaId: string | null }
  | { kind: 'addSpots'; areaId: string | null }
  | { kind: 'spotMenu'; spot: StaffSpot }
  | { kind: 'moveSpot'; spot: StaffSpot; areaId: string | null }
  | { kind: 'moveSpotMenu'; spot: StaffSpot; targetAreaId: string | null }
  | { kind: 'deleteSpot'; spot: StaffSpot };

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
  const apiClient = useApiClient();
  const { tables, reload, tryAgain } = useTables();
  const [dialog, setDialog] = useState<TablesDialog | null>(null);
  // A confirmed one-press action that failed: its confirmation has closed, so the error
  // shows above the list.
  const [actionError, setActionError] = useState<string>();

  function errorText(key: string) {
    return translateCommon.has(key) ? translateCommon(key) : undefined;
  }

  function openDialog(next: TablesDialog) {
    setActionError(undefined);
    setDialog(next);
  }

  function closeDialog() {
    setDialog(null);
  }

  // Every save is followed by reading the list again (ML-0029, decision 3).
  function afterSave() {
    setDialog(null);
    void reload();
  }

  /** A confirmed action: the confirmation closes at once, so it is never sent twice. */
  async function confirmAction(send: () => Promise<ApiResult<unknown>>) {
    setDialog(null);
    const result = await send();
    if (result.outcome !== 'success') {
      setActionError(failureText(result, errorText));
    }
    void reload();
  }

  /** Where a table may move: every other area, and "No area" when it is in one. */
  function moveOptions(
    areas: StaffArea[],
    areaId: string | null,
  ): AreaOption[] {
    return [
      ...areas
        .filter((area) => area.id !== areaId)
        .map((area) => ({ value: area.id, name: area.name })),
      ...(areaId === null
        ? []
        : [{ value: noAreaValue, name: translate('noArea') }]),
    ];
  }

  function spotActions(
    areas: StaffArea[],
    spot: StaffSpot,
    areaId: string | null,
  ): Action[] {
    return [
      {
        label: translate('setSpotMenu'),
        onSelect: () => openDialog({ kind: 'spotMenu', spot }),
      },
      // A table with no area, in a restaurant with no areas, has nowhere to go.
      ...(moveOptions(areas, areaId).length > 0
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

  function afterFailure(failure: ApiFailure) {
    if (
      failure.outcome === 'error' &&
      changedMeanwhileStatuses.includes(failure.statusCode)
    ) {
      void reload();
    }
  }

  const pageTitle = translate('pageTitle');
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-auto text-2xl font-semibold">{pageTitle}</h1>
        {tables.status === 'loaded' && (
          <div className="flex gap-2 max-sm:w-full">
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
                  actions={[
                    {
                      label: translate('addTablesHere'),
                      onSelect: () =>
                        openDialog({ kind: 'addSpots', areaId: area.id }),
                    },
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
                          kind:
                            area.spots.length === 0
                              ? 'deleteEmptyArea'
                              : 'deleteArea',
                          area,
                        }),
                    },
                  ]}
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
                  number={spot.number}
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
                  menu={
                    <SpotMenu
                      menu={spot.menu}
                      fromArea={spot.menuFrom === 'area'}
                      fallback={
                        spot.menuFrom === 'spot'
                          ? scanFallback(area.menu, tables.data.restaurantMenus)
                          : { opens: 'home' }
                      }
                      restaurantMenus={tables.data.restaurantMenus}
                      homeUrl={tables.data.homeUrl}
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
                  number={spot.number}
                  actions={
                    <ActionsMenu
                      label={translate('actions', {
                        name: translate('tableName', { number: spot.number }),
                      })}
                      actions={spotActions(tables.data.list.areas, spot, null)}
                    />
                  }
                  menu={
                    <SpotMenu
                      menu={spot.menu}
                      fromArea={false}
                      fallback={{ opens: 'home' }}
                      restaurantMenus={tables.data.restaurantMenus}
                      homeUrl={tables.data.homeUrl}
                    />
                  }
                />
              ))}
            </AreaCard>
          )}
          {(dialog?.kind === 'createArea' || dialog?.kind === 'renameArea') && (
            <AreaFormDialog
              area={dialog.kind === 'renameArea' ? dialog.area : undefined}
              restaurantMenus={tables.data.restaurantMenus}
              onSpotsNotAdded={(areaName) =>
                setActionError(translate('spotsNotAdded', { name: areaName }))
              }
              onClose={closeDialog}
              onSaved={afterSave}
              onFailed={afterFailure}
            />
          )}
          {dialog?.kind === 'areaMenu' && (
            <MenuDialog
              title={translate('areaMenuTitle', { name: dialog.area.name })}
              hint={translate('areaMenuHint')}
              menuId={dialog.area.menu?.id ?? null}
              restaurantMenus={tables.data.restaurantMenus}
              save={(menuId) =>
                menuId
                  ? apiClient.staff.areas.setMenu(dialog.area.id, { menuId })
                  : apiClient.staff.areas.removeMenu(dialog.area.id)
              }
              onClose={closeDialog}
              onSaved={afterSave}
              onFailed={afterFailure}
            />
          )}
          <ConfirmDialog
            open={dialog?.kind === 'deleteEmptyArea'}
            danger
            title={
              dialog?.kind === 'deleteEmptyArea'
                ? translate('deleteAreaTitle', { name: dialog.area.name })
                : ''
            }
            description={translate('deleteAreaEmpty')}
            confirmLabel={translate('delete')}
            cancelLabel={translate('cancel')}
            onConfirm={() => {
              if (dialog?.kind === 'deleteEmptyArea') {
                const areaId = dialog.area.id;
                void confirmAction(() => apiClient.staff.areas.delete(areaId));
              }
            }}
            onCancel={closeDialog}
          />
          {dialog?.kind === 'deleteArea' && (
            <DeleteAreaDialog
              area={dialog.area}
              areas={tables.data.list.areas}
              onAskAboutMenus={(targetAreaId) =>
                setDialog({
                  kind: 'deleteAreaMenus',
                  area: dialog.area,
                  targetAreaId,
                })
              }
              onClose={closeDialog}
              onSaved={afterSave}
              onFailed={afterFailure}
            />
          )}
          {dialog?.kind === 'addSpots' && (
            <AddSpotsDialog
              areaId={dialog.areaId}
              areas={tables.data.list.areas}
              restaurantMenus={tables.data.restaurantMenus}
              onClose={closeDialog}
              onSaved={afterSave}
              onFailed={afterFailure}
            />
          )}
          {dialog?.kind === 'spotMenu' && (
            <MenuDialog
              title={translate('spotMenuTitle', { number: dialog.spot.number })}
              hint={translate('spotMenuHint')}
              menuId={
                dialog.spot.menuFrom === 'spot'
                  ? (dialog.spot.menu?.id ?? null)
                  : null
              }
              restaurantMenus={tables.data.restaurantMenus}
              save={(menuId) =>
                menuId
                  ? apiClient.staff.spots.setMenu(dialog.spot.id, { menuId })
                  : apiClient.staff.spots.removeMenu(dialog.spot.id)
              }
              onClose={closeDialog}
              onSaved={afterSave}
              onFailed={afterFailure}
            />
          )}
          {dialog?.kind === 'moveSpot' && (
            <MoveSpotDialog
              spot={dialog.spot}
              options={moveOptions(tables.data.list.areas, dialog.areaId)}
              onAskAboutMenu={(targetAreaId) =>
                setDialog({
                  kind: 'moveSpotMenu',
                  spot: dialog.spot,
                  targetAreaId,
                })
              }
              onClose={closeDialog}
              onSaved={afterSave}
              onFailed={afterFailure}
            />
          )}
          {dialog?.kind === 'moveSpotMenu' && (
            <MoveSpotMenuQuestion
              spot={dialog.spot}
              target={tables.data.list.areas.find(
                (area) => area.id === dialog.targetAreaId,
              )}
              answer={(keepOwnMenu) =>
                apiClient.staff.spots.move(dialog.spot.id, {
                  areaId: dialog.targetAreaId,
                  keepOwnMenu,
                })
              }
              onClose={closeDialog}
              onSaved={afterSave}
              onFailed={afterFailure}
            />
          )}
          <ConfirmDialog
            open={dialog?.kind === 'deleteSpot'}
            danger
            title={
              dialog?.kind === 'deleteSpot'
                ? translate('deleteSpotTitle', { number: dialog.spot.number })
                : ''
            }
            description={
              dialog?.kind === 'deleteSpot'
                ? translate('deleteSpotBody', { number: dialog.spot.number })
                : ''
            }
            confirmLabel={translate('delete')}
            cancelLabel={translate('cancel')}
            onConfirm={() => {
              if (dialog?.kind === 'deleteSpot') {
                const spotId = dialog.spot.id;
                void confirmAction(() => apiClient.staff.spots.delete(spotId));
              }
            }}
            onCancel={closeDialog}
          />
          {dialog?.kind === 'deleteAreaMenus' && (
            <DeleteAreaMenusQuestion
              area={dialog.area}
              target={tables.data.list.areas.find(
                (area) => area.id === dialog.targetAreaId,
              )}
              answer={(keepOwnMenus) =>
                moveSpotsAndDeleteArea(
                  apiClient,
                  dialog.area.id,
                  dialog.targetAreaId,
                  keepOwnMenus,
                )
              }
              onClose={closeDialog}
              onSaved={afterSave}
              onFailed={afterFailure}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * The second step of deleting an area: once, for all its tables with a menu of their own
 * — keep them, or take the chosen area's menu (remove them, when it has none).
 */
function DeleteAreaMenusQuestion({
  area,
  target,
  answer,
  onClose,
  onSaved,
  onFailed,
}: {
  area: StaffArea;
  /** The chosen area; none for "No area". */
  target: StaffArea | undefined;
  answer: (keepOwnMenus: boolean) => Promise<ApiResult<unknown>>;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
}) {
  const translate = useTranslations('tables');
  const count = area.spots.filter((spot) => spot.menuFrom === 'spot').length;
  const targetMenu = target?.menu;
  return (
    <KeepMenusQuestion
      title={translate('deleteAreaWithSpotsTitle', { name: area.name })}
      question={
        target && targetMenu
          ? translate('keepOrTakeMenus', {
              count,
              area: target.name,
              menu: targetMenu.name,
            })
          : translate('keepOrRemoveMenus', { count })
      }
      keepLabel={
        target && targetMenu ? translate('keepTheirOwn') : translate('keep')
      }
      clearLabel={
        target && targetMenu ? translate('takeAreaMenu') : translate('remove')
      }
      answer={answer}
      onClose={onClose}
      onSaved={onSaved}
      onFailed={onFailed}
    />
  );
}

/**
 * Moving a table with a menu of its own: keep it, or take the new area's menu (remove it,
 * when the new place has none) (SPEC-0003, FR8).
 */
function MoveSpotMenuQuestion({
  spot,
  target,
  answer,
  onClose,
  onSaved,
  onFailed,
}: {
  spot: StaffSpot;
  /** The chosen area; none for "No area". */
  target: StaffArea | undefined;
  answer: (keepOwnMenu: boolean) => Promise<ApiResult<unknown>>;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
}) {
  const translate = useTranslations('tables');
  const ownMenuName = spot.menu?.name ?? '';
  const targetMenu = target?.menu;
  return (
    <KeepMenusQuestion
      title={translate('moveSpotTitle', { number: spot.number })}
      question={
        target && targetMenu
          ? translate('keepOrTakeMenu', {
              own: ownMenuName,
              area: target.name,
              menu: targetMenu.name,
            })
          : translate('keepOrRemoveMenu', { own: ownMenuName })
      }
      keepLabel={
        target && targetMenu ? translate('keepItsOwn') : translate('keep')
      }
      clearLabel={
        target && targetMenu ? translate('takeAreaMenu') : translate('remove')
      }
      answer={answer}
      onClose={onClose}
      onSaved={onSaved}
      onFailed={onFailed}
    />
  );
}
