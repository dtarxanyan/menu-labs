import { Clock, EyeOff, ShoppingBasket } from 'lucide-react';

/** Why a guest does not see something, as the veil draws it. */
export type HiddenReason = 'hidden' | 'outsideTimeWindow' | 'empty';

const reasonIcons = {
  hidden: EyeOff,
  outsideTimeWindow: Clock,
  empty: ShoppingBasket,
};

/**
 * A grey veil over a photo a guest does not see now, with a round drawing of why and its
 * words — the item's own texts stay clear beside it (ML-0019 planning, agreed on the
 * mock-up). It fills the frame it is put in.
 */
export function HiddenVeil({
  reason,
  text,
  compact = false,
  bare = false,
}: {
  reason: HiddenReason;
  text: string;
  /** On a cover: smaller, at the top, leaving the name below it clear. */
  compact?: boolean;
  /**
   * On a list's small photo: the grey alone, too small for a drawing — the reason goes in
   * the row's badges (ML-0020 planning, agreed on the mock-up).
   */
  bare?: boolean;
}) {
  if (bare) {
    return (
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 bg-foreground/40 backdrop-grayscale"
      />
    );
  }
  const Icon = reasonIcons[reason];
  return (
    <div
      className={
        compact
          ? 'absolute inset-0 z-10 grid content-start justify-items-center gap-2 bg-foreground/40 pt-3.5 text-primary-foreground backdrop-grayscale'
          : 'absolute inset-0 z-10 grid content-center justify-items-center gap-2 bg-foreground/40 text-primary-foreground backdrop-grayscale'
      }
    >
      <span
        className={`grid place-items-center rounded-full border-[1.5px] border-primary-foreground/65 bg-foreground/50 ${compact ? 'size-[46px]' : 'size-[58px]'}`}
      >
        <Icon
          aria-hidden="true"
          className={compact ? 'size-[22px]' : 'size-7'}
        />
      </span>
      <span className="rounded-full bg-foreground/50 px-2.5 py-0.5 text-[13px] font-semibold">
        {text}
      </span>
    </div>
  );
}
