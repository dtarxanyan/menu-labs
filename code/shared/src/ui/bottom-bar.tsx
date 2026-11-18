import type { ReactNode } from 'react';

/**
 * The bottom bar of a guest's page: a frame with places of its own, floating at the
 * bottom, clear of the phone's bar, and on a wide screen keeping to the page's column. It
 * draws nothing of its own; what joins later — an account, a sign-in — gets its own place
 * beside these (ML-0018 planning).
 */
export function BottomBar({
  start,
  end,
}: {
  /** At the left: the menus button. */
  start?: ReactNode;
  /** At the right: the view switch. */
  end?: ReactNode;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(16px+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-[640px] items-center px-4">
      {start && <div className="pointer-events-auto">{start}</div>}
      {end && <div className="pointer-events-auto ml-auto">{end}</div>}
    </div>
  );
}
