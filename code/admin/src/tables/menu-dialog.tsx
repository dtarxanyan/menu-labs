import type { ApiResult, StaffMenu } from '@menu-labs/shared/api';
import { Form } from '@menu-labs/shared/ui/components/form';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import type { ApiFailure } from '@/forms/form-errors';
import { useApiFormSubmit } from '@/forms/use-api-form-submit';
import { FormButtons } from './form-buttons';
import { FormDialog } from './form-dialog';
import { chosenMenuId, MenuField, menuFieldValue } from './menu-field';

type MenuDialogProps = {
  title: string;
  hint: string;
  /** The menu chosen now, if any. */
  menuId: string | null;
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
  menuId,
  restaurantMenus,
  save,
  onClose,
  onSaved,
  onFailed,
}: MenuDialogProps) {
  const translate = useTranslations('tables');
  const form = useForm<{ menuId: string }>({
    defaultValues: { menuId: menuFieldValue(menuId, restaurantMenus) },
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
          onSubmit={form.handleSubmit(submit)}
          className="flex flex-1 flex-col gap-4"
        >
          <MenuField
            control={form.control}
            restaurantMenus={restaurantMenus}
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
