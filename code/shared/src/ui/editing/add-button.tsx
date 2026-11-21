import { Plus } from 'lucide-react';

/** "+ Dish", "+ Category", "+ Menu": a dashed place where the new one will stand. */
export function AddButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed p-3.5 font-semibold text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
    >
      <Plus aria-hidden="true" className="size-[18px]" />
      {label}
    </button>
  );
}
