import { Switch } from '@menu-labs/shared/ui/components/switch';
import { useId } from 'react';

/** A setting a switch turns on and off: its name, and under it what turning it does. */
export function SwitchField({
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="min-w-0">
        <span className="block">{label}</span>
        {hint && (
          <span className="block text-[13px] text-muted-foreground">
            {hint}
          </span>
        )}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
