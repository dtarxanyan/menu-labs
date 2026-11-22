import { useId } from 'react';
import { AddRow } from '@menu-labs/shared/ui/editing/add-row';

/**
 * "No menu" or "No category" at the end of a menu page in edit mode: what is in none,
 * which guests do not see, each with its button to put it back — "+ Into this menu"
 * (SPEC-0002, FR25; ML-0020, agreed on the mock-up). Drawn by the app only when it holds
 * something.
 */
export function OutsideSection({
  title,
  description,
  items,
  buttonLabel,
  onPick,
}: {
  title: string;
  /** One line: what is here, and that guests do not see it. */
  description: string;
  items: { id: string; name: string; note?: string }[];
  buttonLabel: string;
  onPick: (id: string) => void;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="mt-7 grid gap-2.5 rounded-2xl border-[1.5px] border-dashed p-3.5"
    >
      <h3
        id={titleId}
        className="flex items-center gap-2 text-lg font-semibold"
      >
        {title}
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">
          {items.length}
        </span>
      </h3>
      <p className="text-[13px] text-muted-foreground">{description}</p>
      <ul className="grid gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <AddRow
              name={item.name}
              note={item.note}
              buttonLabel={buttonLabel}
              onAdd={() => onPick(item.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
