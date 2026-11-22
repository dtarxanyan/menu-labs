import type { ReactNode } from 'react';

/*
 * The pieces every section's head is built from, so the page keeps one rhythm, as the
 * mock-up's last pass set it: one size for every section title, one for every lede.
 */

/** The small capitals over a section's title; apricot on a dark section. */
export function Eyebrow({
  children,
  onDark = false,
}: {
  children: ReactNode;
  onDark?: boolean;
}) {
  return (
    <span
      className={`text-xs leading-[1.5] font-bold tracking-[0.14em] uppercase ${
        onDark ? 'text-(--apricot)' : 'text-(--pomegranate)'
      }`}
    >
      {children}
    </span>
  );
}

export function SectionTitle({
  children,
  id,
  className = '',
}: {
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={`text-[clamp(28px,3.6vw,44px)] leading-[1.12] font-bold tracking-[-0.02em] ${className}`}
    >
      {children}
    </h2>
  );
}

export function Lede({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={`text-lg leading-[1.6] text-(--muted-foreground) ${className}`}
    >
      {children}
    </p>
  );
}
