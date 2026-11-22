/**
 * One action at the bottom of an item's sheet: what it is, what happens to the item, and
 * its button — "Take out" (ML-0020, agreed on the mock-up). The confirmation before it is
 * the app's (SPEC-0002, FR38).
 */
export function SheetActionRow({
  title,
  note,
  buttonLabel,
  onClick,
}: {
  title: string;
  note: string;
  buttonLabel: string;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <b className="block font-semibold">{title}</b>
        <small className="block text-[13px] text-muted-foreground">
          {note}
        </small>
      </div>
      <button
        type="button"
        onClick={onClick}
        className="inline-flex h-[34px] shrink-0 items-center rounded-full border px-3 text-[13px] font-semibold"
      >
        {buttonLabel}
      </button>
    </div>
  );
}
