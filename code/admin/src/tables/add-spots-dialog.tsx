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
import { addSpotsSchema, type AddSpotsValues } from './add-spots-schema';
import { AreaField, chosenAreaId, noAreaValue } from './area-field';
import { FormButtons } from './form-buttons';
import { FormDialog } from './form-dialog';
import { chosenMenuId, MenuField, noMenuValue } from './menu-field';

type AddSpotsDialogProps = {
  /** The area to start with; null for "No area". */
  areaId: string | null;
  areas: StaffArea[];
  restaurantMenus: StaffMenu[];
  onClose: () => void;
  onSaved: () => void;
  onFailed: (failure: ApiFailure) => void;
};

/**
 * New tables by how many, 1 to 100, with an area and a menu; the API numbers them after
 * the highest ever (SPEC-0003, FR5, FR6). No preview of the numbers: the page cannot know
 * the deleted ones (ML-0029, decision 8).
 */
export function AddSpotsDialog({
  areaId,
  areas,
  restaurantMenus,
  onClose,
  onSaved,
  onFailed,
}: AddSpotsDialogProps) {
  const translate = useTranslations('tables');
  const translateCommon = useTranslations('common');
  const apiClient = useApiClient();

  const schema = useMemo(
    () => addSpotsSchema((code) => translateCommon(`fieldErrors.${code}`)),
    [translateCommon],
  );
  const form = useForm<AddSpotsValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      quantity: '1',
      areaId: areaId ?? noAreaValue,
      menuId: noMenuValue,
    },
  });
  const { submit, commonError, isSending } = useApiFormSubmit(
    form,
    (values) => {
      const chosenArea = chosenAreaId(values.areaId);
      const chosenMenu = chosenMenuId(values.menuId);
      return apiClient.staff.spots.create({
        quantity: Number(values.quantity),
        ...(chosenArea ? { areaId: chosenArea } : {}),
        ...(chosenMenu ? { menuId: chosenMenu } : {}),
      });
    },
    { onSaved, onFailed },
  );

  return (
    <FormDialog title={translate('addTables')} onClose={onClose}>
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(submit)}
          className="flex flex-1 flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="quantity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{translate('quantityLabel')}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={fewestSpots}
                    max={mostSpots}
                    step={1}
                    className="h-11 sm:h-9"
                    placeholder={translate('quantityPlaceholder')}
                    {...field}
                  />
                </FormControl>
                <FormDescription>{translate('quantityHint')}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <AreaField
            control={form.control}
            label={translate('areaLabel')}
            options={[
              { value: noAreaValue, name: translate('noArea') },
              ...areas.map((area) => ({ value: area.id, name: area.name })),
            ]}
          />
          <MenuField
            control={form.control}
            restaurantMenus={restaurantMenus}
            hint={translate('tablesMenuHint')}
          />
          <FormButtons
            commonError={commonError}
            submitLabel={translate('create')}
            isSending={isSending}
            onCancel={onClose}
          />
        </form>
      </Form>
    </FormDialog>
  );
}
