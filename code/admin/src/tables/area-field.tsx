import {
  FormControl,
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

/** "No area" in the picker: Radix's Select takes no empty value. */
export const noAreaValue = 'none';

/** The chosen area for the API: an id, or null for "No area". */
export function chosenAreaId(fieldValue: string): string | null {
  return fieldValue === noAreaValue ? null : fieldValue;
}

export type AreaOption = { value: string; name: string };

/**
 * Where tables of an area may go — a table moved, or an area's tables before it is
 * deleted: every other area, then "No area" unless they are there already.
 */
export function otherPlaces(
  areas: { id: string; name: string }[],
  areaId: string | null,
  noAreaName: string,
): AreaOption[] {
  return [
    ...areas
      .filter((area) => area.id !== areaId)
      .map((area) => ({ value: area.id, name: area.name })),
    ...(areaId === null ? [] : [{ value: noAreaValue, name: noAreaName }]),
  ];
}

/** Where tables go: the areas offered, "No area" among them when it is offered. */
export function AreaField<FormValues extends FieldValues & { areaId: string }>({
  control,
  label,
  options,
}: {
  control: Control<FormValues>;
  label: string;
  options: AreaOption[];
}) {
  return (
    <FormField
      control={control}
      name={'areaId' as Path<FormValues>}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className="h-11 w-full sm:h-9">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
