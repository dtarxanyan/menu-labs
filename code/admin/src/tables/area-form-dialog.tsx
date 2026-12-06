import { zodResolver } from '@hookform/resolvers/zod';
import type { StaffArea, StaffMenu } from '@menu-labs/shared/api';
import {
  Form,
  FormControl,
  FormDescription,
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
import { fewestSpots, mostSpots } from '@/forms/field-rules';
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
  /** The new area was made, but its tables were not: the page says so once it closes. */
  onSpotsNotAdded: (areaName: string) => void;
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
};

/**
 * A new area — its name, its menu and how many tables to make in it — or a new name for
 * one (SPEC-0003, FR1, FR2).
 */
export function AreaFormDialog({
  area,
  restaurantMenus,
  onSpotsNotAdded,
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
    defaultValues: {
      name: area?.name ?? '',
      menuId: noMenuValue,
      spotCount: '',
    },
  });

  const { submit, commonError, isSending } = useApiFormSubmit(
    form,
    async (values) => {
      if (area) {
        return apiClient.staff.areas.rename(area.id, { name: values.name });
      }
      const menuId = chosenMenuId(values.menuId);
      const created = await apiClient.staff.areas.create({
        name: values.name,
        ...(menuId ? { menuId } : {}),
      });
      if (created.outcome !== 'success' || values.spotCount === '') {
        return created;
      }
      // Two calls (ML-0029, decision 10). The area stands once the first succeeds: a
      // failure of the second must not leave the form open, as sending it again would
      // only meet "name taken". The form closes and the page says what is missing.
      const spots = await apiClient.staff.spots.create({
        quantity: Number(values.spotCount),
        areaId: created.data.id,
      });
      if (spots.outcome !== 'success') {
        onSpotsNotAdded(values.name);
      }
      return created;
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
            <>
              <MenuField
                control={form.control}
                restaurantMenus={restaurantMenus}
                hint={translate('areaMenuHint')}
              />
              <FormField
                control={form.control}
                name="spotCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{translate('spotCountLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={fewestSpots}
                        max={mostSpots}
                        step={1}
                        className="h-11 sm:h-9"
                        placeholder={translate('spotCountPlaceholder')}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {translate('spotCountHint')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>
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
