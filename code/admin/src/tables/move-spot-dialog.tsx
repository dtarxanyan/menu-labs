import type { StaffSpot } from '@menu-labs/shared/api';
import { Form } from '@menu-labs/shared/ui/components/form';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { useApiClient } from '@/api/api-client-context';
import type { ApiFailure } from '@/forms/form-errors';
import { useApiFormSubmit } from '@/forms/use-api-form-submit';
import { AreaField, chosenAreaId, type AreaOption } from './area-field';
import { FormButtons } from './form-buttons';
import { FormDialog } from './form-dialog';

type MoveSpotDialogProps = {
  spot: StaffSpot;
  /** Where it may go: every other area, and "No area" when it has one. */
  options: AreaOption[];
  /** When the table has a menu of its own: ask about it next. */
  onAskAboutMenu: (targetAreaId: string | null) => void;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
};

/**
 * A table to another area or to "No area". With a menu of its own, the question comes
 * next; without one it moves at once and reads the new area's menu (SPEC-0003, FR8).
 */
export function MoveSpotDialog({
  spot,
  options,
  onAskAboutMenu,
  onClose,
  onSaved,
  onFailed,
}: MoveSpotDialogProps) {
  const translate = useTranslations('tables');
  const apiClient = useApiClient();
  const hasOwnMenu = spot.menuFrom === 'spot';

  const form = useForm<{ areaId: string }>({
    defaultValues: { areaId: options[0].value },
  });
  const { submit, commonError, isSending } = useApiFormSubmit(
    form,
    // No menu of its own, so there is nothing to keep.
    (values) =>
      apiClient.staff.spots.move(spot.id, {
        areaId: chosenAreaId(values.areaId),
        keepOwnMenu: true,
      }),
    { onSaved, onFailed },
  );

  return (
    <FormDialog
      title={translate('moveSpotTitle', { number: spot.number })}
      onClose={onClose}
    >
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit((values) =>
            hasOwnMenu
              ? onAskAboutMenu(chosenAreaId(values.areaId))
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
            submitLabel={hasOwnMenu ? translate('next') : translate('move')}
            isSending={isSending}
            onCancel={onClose}
          />
        </form>
      </Form>
    </FormDialog>
  );
}
