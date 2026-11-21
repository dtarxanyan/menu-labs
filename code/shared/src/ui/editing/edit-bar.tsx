import { Pencil } from 'lucide-react';

/**
 * The bar that sticks to the top while editing: what is being edited, the way to the
 * admin, and "Done" (ML-0019 planning, agreed on the mock-up). It only presents.
 */
export function EditBar({
  title,
  toAdmin,
  done,
}: {
  title: string;
  toAdmin: { label: string; address: string } | null;
  done: { label: string; onClick: () => void };
}) {
  return (
    <div className="sticky top-0 z-30 bg-primary px-4 py-2 text-primary-foreground">
      <div className="mx-auto flex max-w-[640px] items-center gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
          <Pencil aria-hidden="true" className="size-4 shrink-0" />
          <span className="truncate">{title}</span>
        </span>
        <span className="flex-1" />
        {toAdmin && (
          <a
            href={toAdmin.address}
            className="rounded-full border border-primary-foreground/25 px-3 py-1.5 text-[13px] font-medium whitespace-nowrap"
          >
            {toAdmin.label}
          </a>
        )}
        <button
          type="button"
          onClick={done.onClick}
          className="rounded-full bg-primary-foreground px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-primary"
        >
          {done.label}
        </button>
      </div>
    </div>
  );
}
