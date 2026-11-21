import { Pencil } from 'lucide-react';

/** "Edit" beside the language switcher. It only presents: the app decides who sees it. */
export function StartEditButton({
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
      className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-3 text-sm font-medium"
    >
      <Pencil aria-hidden="true" className="size-4" />
      {label}
    </button>
  );
}
