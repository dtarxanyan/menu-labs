import type { ReactNode } from 'react';

/**
 * The page's content width, 1180px, with a side gutter that also clears a phone's
 * rounded corner or notch.
 */
export function PageWidth({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mx-auto w-full max-w-[1180px] pr-[max(20px,env(safe-area-inset-right,0px))] pl-[max(20px,env(safe-area-inset-left,0px))] ${className}`}
    >
      {children}
    </div>
  );
}
