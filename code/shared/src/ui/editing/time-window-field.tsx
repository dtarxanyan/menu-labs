import { Input } from '@menu-labs/shared/ui/components/input';
import { Switch } from '@menu-labs/shared/ui/components/switch';
import { useId } from 'react';

/** A window of the day, 24-hour, "HH:MM" — across midnight allowed (SPEC-0002, FR11). */
export type TimeWindowValue = { startsAt: string; endsAt: string };

/**
 * "Time shown": a switch — off, all day; on, two 24-hour times. It only presents: the app
 * keeps the window and checks it.
 */
export function TimeWindowField({
  label,
  allDayText,
  value,
  onChange,
  defaultWindow,
  labels,
  hint,
  error,
}: {
  label: string;
  /** Under the label while there is no window: "All day". */
  allDayText: string;
  value: TimeWindowValue | null;
  onChange: (value: TimeWindowValue | null) => void;
  /** The window the switch starts from. */
  defaultWindow: TimeWindowValue;
  labels: { startsAt: string; endsAt: string };
  hint?: string;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="grid gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="min-w-0">
          <span className="block">{label}</span>
          <span className="block text-[13px] text-muted-foreground">
            {value ? `${value.startsAt}–${value.endsAt}` : allDayText}
          </span>
        </label>
        <Switch
          id={id}
          checked={value !== null}
          onCheckedChange={(on) => onChange(on ? defaultWindow : null)}
        />
      </div>
      {value && (
        <div className="flex items-center gap-2.5">
          <Input
            type="time"
            step={60}
            aria-label={labels.startsAt}
            value={value.startsAt}
            onChange={(event) =>
              onChange({ ...value, startsAt: event.target.value })
            }
          />
          <span aria-hidden="true">—</span>
          <Input
            type="time"
            step={60}
            aria-label={labels.endsAt}
            value={value.endsAt}
            onChange={(event) =>
              onChange({ ...value, endsAt: event.target.value })
            }
          />
        </div>
      )}
      {value && hint && (
        <span className="text-[13px] text-muted-foreground">{hint}</span>
      )}
      {error && (
        <span role="alert" className="text-[13px] font-medium text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
