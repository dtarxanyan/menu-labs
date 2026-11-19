import { cn } from 'cn';
import { ImageIcon, List } from 'lucide-react';

type View = 'photos' | 'list';

/**
 * The guest's choice of how a menu is drawn — large photos or a list — two small buttons
 * in glass. It only presents: the app keeps the choice and decides what choosing does
 * (ML-0018 planning).
 */
export function ViewSwitch({
  value,
  onChange,
  labels,
}: {
  value: View;
  onChange: (view: View) => void;
  labels: { group: string; photos: string; list: string };
}) {
  const choices: { view: View; label: string; Icon: typeof List }[] = [
    { view: 'photos', label: labels.photos, Icon: ImageIcon },
    { view: 'list', label: labels.list, Icon: List },
  ];
  return (
    <div
      role="group"
      aria-label={labels.group}
      className="flex gap-0.5 rounded-full border bg-background/80 p-[3px] shadow-lg backdrop-blur-md"
    >
      {choices.map(({ view, label, Icon }) => (
        <button
          key={view}
          type="button"
          aria-label={label}
          aria-pressed={view === value}
          onClick={() => onChange(view)}
          className={cn(
            'grid h-7 w-8 place-items-center rounded-full transition-colors',
            view === value
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground',
          )}
        >
          <Icon aria-hidden="true" className="size-4" />
        </button>
      ))}
    </div>
  );
}
