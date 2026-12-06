import type { ApiResult, SpotMenu, StaffMenu } from '@menu-labs/shared/api';
import { Form } from '@menu-labs/shared/ui/components/form';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import type { ApiFailure } from '@/forms/form-errors';
import { useApiFormSubmit } from '@/forms/use-api-form-submit';
import { FormButtons } from './form-buttons';
import { FormDialog } from './form-dialog';
import { chosenMenuId, MenuField, noMenuValue } from './menu-field';

type MenuDialogProps = {
  title: string;
  hint: string;
  /** The menu chosen now, if any — deleted too. */
  menu: SpotMenu | null;
  restaurantMenus: StaffMenu[];
  /** Sets the menu, or removes it for null. */
  save: (menuId: string | null) => Promise<ApiResult<unknown>>;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
};

/** Which menu an area or a table opens, or none (SPEC-0003, FR2, FR7). */
export function MenuDialog({
  title,
  hint,
  menu,
  restaurantMenus,
  save,
  onClose,
  onSaved,
  onFailed,
}: MenuDialogProps) {
  const translate = useTranslations('tables');
  const currentValue = menu?.id ?? noMenuValue;
  const isDeleted =
    menu !== null &&
    !restaurantMenus.some((candidate) => candidate.id === menu.id);
  const form = useForm<{ menuId: string }>({
    defaultValues: { menuId: currentValue },
  });
  const { submit, commonError, isSending } = useApiFormSubmit(
    form,
    (values) => save(chosenMenuId(values.menuId)),
    { onSaved, onFailed },
  );

  return (
    <FormDialog title={title} onClose={onClose}>
      <Form {...form}>
        <form
          noValidate
          // Nothing chosen anew: nothing to send — a deleted menu is not removed by
          // pressing "Save" alone.
          onSubmit={form.handleSubmit((values) =>
            values.menuId === currentValue ? onClose() : submit(values),
          )}
          className="flex flex-1 flex-col gap-4"
        >
          <MenuField
            control={form.control}
            restaurantMenus={restaurantMenus}
            deletedMenu={isDeleted ? menu : null}
            hint={hint}
          />
          <FormButtons
            commonError={commonError}
            submitLabel={translate('save')}
            isSending={isSending}
            onCancel={onClose}
          />
        </form>
      </Form>
    </FormDialog>
  );
}
