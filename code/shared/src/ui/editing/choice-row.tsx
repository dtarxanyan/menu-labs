import { ChevronRight } from 'lucide-react';

/**
 * One choice in a sheet's list, pressed whole — a category to put a dish into, "New dish"
 * (ML-0020, agreed on the mock-up).
 */
export function ChoiceRow({
  title,
  note,
  onClick,
}: {
  title: string;
  note?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-xl border bg-background px-3 py-2.5 text-left"
    >
      <span className="min-w-0 flex-1">
        <b className="block truncate font-semibold">{title}</b>
        {note && (
          <small className="block text-[13px] text-muted-foreground">
            {note}
          </small>
        )}
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-[18px] text-muted-foreground"
      />
    </button>
  );
}
