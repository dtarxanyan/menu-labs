import { zodResolver } from '@hookform/resolvers/zod';
import type { StaffArea, StaffMenu } from '@menu-labs/shared/api';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@menu-labs/shared/ui/components/form';
import { Input } from '@menu-labs/shared/ui/components/input';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { useApiClient } from '@/api/api-client-context';
import type { ApiFailure } from '@/forms/form-errors';
import { useApiFormSubmit } from '@/forms/use-api-form-submit';
import { areaFormSchema, type AreaFormValues } from './area-form-schema';
import { FormButtons } from './form-buttons';
import { FormDialog } from './form-dialog';
import { chosenMenuId, MenuField, noMenuValue } from './menu-field';

type AreaFormDialogProps = {
  /** The area to rename; none makes a new one, with its menu. */
  area?: StaffArea;
  restaurantMenus: StaffMenu[];
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
};

/** A new area — its name and menu — or a new name for one (SPEC-0003, FR1, FR2). */
export function AreaFormDialog({
  area,
  restaurantMenus,
  onClose,
  onSaved,
  onFailed,
}: AreaFormDialogProps) {
  const translate = useTranslations('tables');
  const translateCommon = useTranslations('common');
  const apiClient = useApiClient();

  const schema = useMemo(
    () => areaFormSchema((code) => translateCommon(`fieldErrors.${code}`)),
    [translateCommon],
  );
  const form = useForm<AreaFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: area?.name ?? '', menuId: noMenuValue },
  });

  const { submit, commonError, isSending } = useApiFormSubmit(
    form,
    (values) => {
      if (area) {
        return apiClient.staff.areas.rename(area.id, { name: values.name });
      }
      const menuId = chosenMenuId(values.menuId);
      return apiClient.staff.areas.create({
        name: values.name,
        ...(menuId ? { menuId } : {}),
      });
    },
    { onSaved, onFailed, fieldOfMessage: { areaNameTaken: 'name' } },
  );

  return (
    <FormDialog
      title={
        area
          ? translate('renameAreaTitle', { name: area.name })
          : translate('newArea')
      }
      onClose={onClose}
    >
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(submit)}
          className="flex flex-1 flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{translate('nameLabel')}</FormLabel>
                <FormControl>
                  <Input
                    className="h-11 sm:h-9"
                    placeholder={translate('namePlaceholder')}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {!area && (
            <MenuField
              control={form.control}
              restaurantMenus={restaurantMenus}
              hint={translate('areaMenuHint')}
            />
          )}
          <FormButtons
            commonError={commonError}
            submitLabel={area ? translate('save') : translate('create')}
            isSending={isSending}
            onCancel={onClose}
          />
        </form>
      </Form>
    </FormDialog>
  );
}
