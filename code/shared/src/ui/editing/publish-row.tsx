import { Switch } from '@menu-labs/shared/ui/components/switch';
import { useId } from 'react';

/** "Menu published": a switch, with what a guest sees now under its name. */
export function PublishRow({
  label,
  description,
  published,
  onPublishedChange,
}: {
  label: string;
  description: string;
  published: boolean;
  onPublishedChange: (published: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="mt-1.5 mb-3.5 flex items-center justify-between gap-3 rounded-xl bg-muted px-3.5 py-3">
      <label htmlFor={id} className="min-w-0">
        <span className="block font-semibold">{label}</span>
        <span className="block text-[13px] text-muted-foreground">
          {description}
        </span>
      </label>
      <Switch id={id} checked={published} onCheckedChange={onPublishedChange} />
    </div>
  );
}
