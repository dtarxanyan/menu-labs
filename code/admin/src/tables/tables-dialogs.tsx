import type { ApiResult, StaffArea, StaffSpot } from '@menu-labs/shared/api';
import { ConfirmDialog } from '@menu-labs/shared/ui/editing/confirm-dialog';
import { useTranslations } from 'use-intl';
import { useApiClient } from '@/api/api-client-context';
import type { ApiFailure } from '@/forms/form-errors';
import { AddSpotsDialog } from './add-spots-dialog';
import { otherPlaces } from './area-field';
import { AreaFormDialog } from './area-form-dialog';
import { DeleteAreaDialog } from './delete-area-dialog';
import { KeepMenusQuestion } from './keep-menus-question';
import { MenuDialog } from './menu-dialog';
import { MoveSpotDialog } from './move-spot-dialog';
import { moveSpotsAndDeleteArea } from './move-spots-and-delete-area';
import type { TablesData } from './use-tables';

/** The dialog open on the page, if any. */
export type TablesDialog =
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

type TablesDialogsProps = {
  dialog: TablesDialog | null;
  data: TablesData;
  /** The next step of a dialog in two steps. */
  onNextStep: (next: TablesDialog) => void;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
  /** Reads the list again, whatever the failure. */
  onReload: () => void;
  /** A one-press action, confirmed: the page sends it and shows its failure. */
  onConfirmed: (send: () => Promise<ApiResult<unknown>>) => void;
  onSpotsNotAdded: (areaName: string) => void;
};

/** Every dialog the "Tables" page opens, one at a time. */
export function TablesDialogs({
  dialog,
  data,
  onNextStep,
  onClose,
  onSaved,
  onFailed,
  onReload,
  onConfirmed,
  onSpotsNotAdded,
}: TablesDialogsProps) {
  const translate = useTranslations('tables');
  const apiClient = useApiClient();
  const { areas } = data.list;
  // Deleting an area takes two calls: if the second fails the tables have moved anyway,
  // so the list is read again after any failure (ML-0029, Flow 4).
  const afterFailureMovingSpots = () => onReload();

  return (
    <>
      {(dialog?.kind === 'createArea' || dialog?.kind === 'renameArea') && (
        <AreaFormDialog
          area={dialog.kind === 'renameArea' ? dialog.area : undefined}
          restaurantMenus={data.restaurantMenus}
          onSpotsNotAdded={onSpotsNotAdded}
          onClose={onClose}
          onSaved={onSaved}
          onFailed={onFailed}
        />
      )}
      {dialog?.kind === 'areaMenu' && (
        <MenuDialog
          title={translate('areaMenuTitle', { name: dialog.area.name })}
          hint={translate('areaMenuHint')}
          menu={dialog.area.menu}
          restaurantMenus={data.restaurantMenus}
          save={(menuId) =>
            menuId
              ? apiClient.staff.areas.setMenu(dialog.area.id, { menuId })
              : apiClient.staff.areas.removeMenu(dialog.area.id)
          }
          onClose={onClose}
          onSaved={onSaved}
          onFailed={onFailed}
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
            onConfirmed(() => apiClient.staff.areas.delete(areaId));
          }
        }}
        onCancel={onClose}
      />
      {dialog?.kind === 'deleteArea' && (
        <DeleteAreaDialog
          area={dialog.area}
          areas={areas}
          onAskAboutMenus={(targetAreaId) =>
            onNextStep({
              kind: 'deleteAreaMenus',
              area: dialog.area,
              targetAreaId,
            })
          }
          onClose={onClose}
          onSaved={onSaved}
          onFailed={afterFailureMovingSpots}
        />
      )}
      {dialog?.kind === 'deleteAreaMenus' && (
        <DeleteAreaMenusQuestion
          area={dialog.area}
          target={areas.find((area) => area.id === dialog.targetAreaId)}
          answer={(keepOwnMenus) =>
            moveSpotsAndDeleteArea(
              apiClient,
              dialog.area.id,
              dialog.targetAreaId,
              keepOwnMenus,
            )
          }
          onClose={onClose}
          onSaved={onSaved}
          onFailed={afterFailureMovingSpots}
        />
      )}
      {dialog?.kind === 'addSpots' && (
        <AddSpotsDialog
          areaId={dialog.areaId}
          areas={areas}
          restaurantMenus={data.restaurantMenus}
          onClose={onClose}
          onSaved={onSaved}
          onFailed={onFailed}
        />
      )}
      {dialog?.kind === 'spotMenu' && (
        <MenuDialog
          title={translate('spotMenuTitle', { number: dialog.spot.number })}
          hint={translate('spotMenuHint')}
          menu={dialog.spot.menuFrom === 'spot' ? dialog.spot.menu : null}
          restaurantMenus={data.restaurantMenus}
          save={(menuId) =>
            menuId
              ? apiClient.staff.spots.setMenu(dialog.spot.id, { menuId })
              : apiClient.staff.spots.removeMenu(dialog.spot.id)
          }
          onClose={onClose}
          onSaved={onSaved}
          onFailed={onFailed}
        />
      )}
      {dialog?.kind === 'moveSpot' && (
        <MoveSpotDialog
          spot={dialog.spot}
          options={otherPlaces(areas, dialog.areaId, translate('noArea'))}
          onAskAboutMenu={(targetAreaId) =>
            onNextStep({
              kind: 'moveSpotMenu',
              spot: dialog.spot,
              targetAreaId,
            })
          }
          onClose={onClose}
          onSaved={onSaved}
          onFailed={onFailed}
        />
      )}
      {dialog?.kind === 'moveSpotMenu' && (
        <MoveSpotMenuQuestion
          spot={dialog.spot}
          target={areas.find((area) => area.id === dialog.targetAreaId)}
          answer={(keepOwnMenu) =>
            apiClient.staff.spots.move(dialog.spot.id, {
              areaId: dialog.targetAreaId,
              keepOwnMenu,
            })
          }
          onClose={onClose}
          onSaved={onSaved}
          onFailed={onFailed}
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
            onConfirmed(() => apiClient.staff.spots.delete(spotId));
          }
        }}
        onCancel={onClose}
      />
    </>
  );
}

type QuestionProps = {
  /** The chosen area; none for "No area". */
  target: StaffArea | undefined;
  answer: (keepOwnMenus: boolean) => Promise<ApiResult<unknown>>;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
};

/**
 * The second step of deleting an area: once, for all its tables with a menu of their own
 * — keep them, or take the chosen area's menu (remove them, when it has none).
 */
function DeleteAreaMenusQuestion({
  area,
  target,
  ...answering
}: QuestionProps & { area: StaffArea }) {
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
      {...answering}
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
  ...answering
}: QuestionProps & { spot: StaffSpot }) {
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
      {...answering}
    />
  );
}
