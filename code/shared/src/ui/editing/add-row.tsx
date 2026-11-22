import { Plus } from 'lucide-react';

/**
 * One item in a list it can be put in from — under "No menu", in the pick sheet of
 * "+ Dish" — its name, a line about it, and its button: "+ Into this menu", "+ Add"
 * (ML-0020, agreed on the mock-up). The button names the item for a screen reader.
 */
export function AddRow({
  name,
  note,
  buttonLabel,
  onAdd,
}: {
  name: string;
  note?: string;
  buttonLabel: string;
  onAdd: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border bg-background px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <b className="block truncate font-semibold">{name}</b>
        {note && (
          <small className="block text-[13px] text-muted-foreground">
            {note}
          </small>
        )}
      </div>
      <button
        type="button"
        onClick={onAdd}
        aria-label={`${buttonLabel}: ${name}`}
        className="inline-flex h-[34px] shrink-0 items-center gap-1 rounded-full bg-primary px-3 text-[13px] font-semibold text-primary-foreground"
      >
        <Plus aria-hidden="true" className="size-4" />
        {buttonLabel}
      </button>
    </div>
  );
}
