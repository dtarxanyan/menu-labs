import type { StaffArea } from '@menu-labs/shared/api';
import { Form } from '@menu-labs/shared/ui/components/form';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { useApiClient } from '@/api/api-client-context';
import type { ApiFailure } from '@/forms/form-errors';
import { useApiFormSubmit } from '@/forms/use-api-form-submit';
import {
  AreaField,
  chosenAreaId,
  noAreaValue,
  type AreaOption,
} from './area-field';
import { FormButtons } from './form-buttons';
import { FormDialog } from './form-dialog';
import { moveSpotsAndDeleteArea } from './move-spots-and-delete-area';

type DeleteAreaDialogProps = {
  /** An area with tables. */
  area: StaffArea;
  /** Every area of the restaurant, to offer the others. */
  areas: StaffArea[];
  /** When some of its tables have a menu of their own: ask about it next. */
  onAskAboutMenus: (targetAreaId: string | null) => void;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
};

/**
 * The first step of deleting an area with tables: where they go — another area or "No
 * area". Only if some have a menu of their own is the second step asked (SPEC-0003, FR3);
 * otherwise this one moves them and deletes the area.
 */
export function DeleteAreaDialog({
  area,
  areas,
  onAskAboutMenus,
  onClose,
  onSaved,
  onFailed,
}: DeleteAreaDialogProps) {
  const translate = useTranslations('tables');
  const apiClient = useApiClient();
  const hasOwnMenus = area.spots.some((spot) => spot.menuFrom === 'spot');

  const options: AreaOption[] = [
    ...areas
      .filter((other) => other.id !== area.id)
      .map((other) => ({ value: other.id, name: other.name })),
    { value: noAreaValue, name: translate('noArea') },
  ];
  const form = useForm<{ areaId: string }>({
    defaultValues: { areaId: options[0].value },
  });
  const { submit, commonError, isSending } = useApiFormSubmit(
    form,
    // No table has a menu of its own, so keeping them changes nothing.
    (values) =>
      moveSpotsAndDeleteArea(
        apiClient,
        area.id,
        chosenAreaId(values.areaId),
        true,
      ),
    { onSaved, onFailed },
  );

  return (
    <FormDialog
      title={translate('deleteAreaWithSpotsTitle', { name: area.name })}
      description={translate('deleteAreaWhere', { count: area.spots.length })}
      onClose={onClose}
    >
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit((values) =>
            hasOwnMenus
              ? onAskAboutMenus(chosenAreaId(values.areaId))
              : submit(values),
          )}
          className="flex flex-1 flex-col gap-4"
        >
          <AreaField
            control={form.control}
            label={translate('moveTo')}
            options={options}
          />
          <FormButtons
            commonError={commonError}
            submitLabel={hasOwnMenus ? translate('next') : translate('delete')}
            submitVariant={hasOwnMenus ? 'default' : 'destructive'}
            isSending={isSending}
            onCancel={onClose}
          />
        </form>
      </Form>
    </FormDialog>
  );
}
