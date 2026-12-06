import type { SpotMenu, StaffMenu } from '@menu-labs/shared/api';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@menu-labs/shared/ui/components/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@menu-labs/shared/ui/components/select';
import type { Control, FieldValues, Path } from 'react-hook-form';
import { useTranslations } from 'use-intl';

/** "No menu" in the picker: Radix's Select takes no empty value. */
export const noMenuValue = 'none';

/** The chosen menu for the API: an id, or null for "No menu". */
export function chosenMenuId(fieldValue: string): string | null {
  return fieldValue === noMenuValue ? null : fieldValue;
}

/**
 * Which menu an area or a table opens: "No menu" and the restaurant's menus, an
 * unpublished one marked so. A deleted menu chosen before stays shown as the choice,
 * marked deleted, but cannot be chosen again (ML-0029, decision 4).
 */
export function MenuField<FormValues extends FieldValues & { menuId: string }>({
  control,
  restaurantMenus,
  deletedMenu,
  hint,
}: {
  control: Control<FormValues>;
  restaurantMenus: StaffMenu[];
  deletedMenu?: SpotMenu | null;
  hint: string;
}) {
  const translate = useTranslations('tables');
  return (
    <FormField
      control={control}
      name={'menuId' as Path<FormValues>}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{translate('menuLabel')}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className="h-11 w-full sm:h-9">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem value={noMenuValue}>{translate('noMenu')}</SelectItem>
              {deletedMenu && (
                <SelectItem value={deletedMenu.id} disabled>
                  {translate('deletedMenuOption', { name: deletedMenu.name })}
                </SelectItem>
              )}
              {restaurantMenus.map((menu) => (
                <SelectItem key={menu.id} value={menu.id}>
                  {menu.published
                    ? menu.name
                    : translate('unpublishedMenuOption', { name: menu.name })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormDescription>{hint}</FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
