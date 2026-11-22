import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

export type OrderFieldLabels = {
  /** Before the field: "Place". */
  place: string;
  /** After it: "of 4". */
  outOf: (count: number) => string;
  up: string;
  down: string;
  /** An example of what is typed: "e.g. 3" (SPEC-0002, FR36). */
  placeholder: string;
  /** Shown under the strip when something else was typed. */
  wholeNumber: string;
};

const wholeNumberPattern = /^-?\d+$/;

/**
 * An item's place in its list: "Place [2] of 4 ↑ ↓" — typed, or one step up or down, on
 * every screen (SPEC-0002, FR23; ML-0020 planning). It checks only that a whole number was
 * typed: below 1 and past the end go to the app as typed, and the API puts them first and
 * last. Compact, in a sheet's row: the field and the arrows alone.
 */
export function OrderField({
  sortOrder,
  count,
  labels,
  onMove,
  compact = false,
  handle,
}: {
  sortOrder: number;
  count: number;
  labels: OrderFieldLabels;
  onMove: (sortOrder: number) => void;
  compact?: boolean;
  /** The list's grip, in front, where the item can be dragged. */
  handle?: ReactNode;
}) {
  const fieldId = useId();
  const errorId = useId();
  const [typed, setTyped] = useState(String(sortOrder));
  const [wrong, setWrong] = useState(false);
  useEffect(() => setTyped(String(sortOrder)), [sortOrder]);

  const commit = () => {
    const value = typed.trim();
    if (value === '' || value === String(sortOrder)) {
      setTyped(String(sortOrder));
      return;
    }
    if (!wholeNumberPattern.test(value)) {
      setWrong(true);
      return;
    }
    onMove(Number(value));
    // The place it lands on comes back as `sortOrder`; when that is the same place — 0
    // typed on the first, a move that failed — the field would keep what was typed.
    setTyped(String(sortOrder));
  };
  const leaveOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.currentTarget.blur();
    }
  };

  const step =
    'grid size-[34px] shrink-0 place-items-center rounded-lg border bg-background disabled:opacity-35';
  return (
    <div className={compact ? undefined : 'border-t bg-muted px-2.5 py-2'}>
      <div className="flex items-center gap-1.5">
        {handle}
        <label
          htmlFor={fieldId}
          className={
            compact
              ? 'sr-only'
              : 'text-[13px] font-medium text-muted-foreground'
          }
        >
          {labels.place}
        </label>
        <input
          id={fieldId}
          inputMode="numeric"
          value={typed}
          placeholder={labels.placeholder}
          aria-invalid={wrong || undefined}
          aria-describedby={wrong ? errorId : undefined}
          onChange={(event) => {
            setTyped(event.target.value);
            setWrong(false);
          }}
          onBlur={commit}
          onKeyDown={leaveOnEnter}
          className={`h-[34px] w-16 rounded-lg border bg-background text-center text-[15px] font-semibold tabular-nums placeholder:text-xs placeholder:font-normal ${compact ? 'ml-auto' : ''}`}
        />
        {!compact && (
          <span className="mr-auto text-[13px] text-muted-foreground tabular-nums">
            {labels.outOf(count)}
          </span>
        )}
        <button
          type="button"
          aria-label={labels.up}
          disabled={sortOrder <= 1}
          onClick={() => onMove(sortOrder - 1)}
          className={step}
        >
          <ChevronUp aria-hidden="true" className="size-[18px]" />
        </button>
        <button
          type="button"
          aria-label={labels.down}
          disabled={sortOrder >= count}
          onClick={() => onMove(sortOrder + 1)}
          className={step}
        >
          <ChevronDown aria-hidden="true" className="size-[18px]" />
        </button>
      </div>
      {wrong && (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 text-[13px] font-medium text-destructive"
        >
          {labels.wholeNumber}
        </p>
      )}
    </div>
  );
}
