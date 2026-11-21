import { Check, CircleAlert } from 'lucide-react';

/**
 * A short notice at the bottom after an edit: "Saved", or that it could not be — read out
 * by a screen reader too. It only presents: the app decides when it shows and goes.
 */
export function EditNotice({
  kind,
  text,
}: {
  kind: 'saved' | 'failed';
  text: string;
}) {
  const Icon = kind === 'saved' ? Check : CircleAlert;
  return (
    <div
      role="status"
      className={`fixed bottom-[calc(24px+env(safe-area-inset-bottom))] left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium shadow-lg ${
        kind === 'saved'
          ? 'bg-primary text-primary-foreground'
          : 'bg-destructive text-primary-foreground'
      }`}
    >
      <Icon aria-hidden="true" className="size-[18px]" />
      {text}
    </div>
  );
}
