/**
 * MenuLabs' mark — a serving cloche on its plate, a spark of AI above it — and its word.
 * The word is left out where room is short (the header on a phone), or where the mark
 * stands alone (a table card).
 */
export function MenulabsLogo({
  wordOnPhones = true,
  word = true,
  onDark = false,
}: {
  wordOnPhones?: boolean;
  /** False: the mark alone. */
  word?: boolean;
  /** On a dark ground: the mark's disc a shade lighter, the word in light letters. */
  onDark?: boolean;
}) {
  return (
    <span className="flex flex-none items-center gap-2">
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        className="block size-7 flex-none"
      >
        <rect
          width="32"
          height="32"
          rx="16"
          className={onDark ? 'fill-(--night-raised)' : 'fill-(--night)'}
        />
        <path d="M7.5 21a8.5 8.5 0 0 1 17 0Z" className="fill-(--paper)" />
        <circle cx="16" cy="11" r="1.6" className="fill-(--paper)" />
        <path
          d="M6 23.6h20"
          strokeWidth="2.2"
          strokeLinecap="round"
          className="stroke-(--pomegranate)"
        />
        <path
          d="M23.5 6.2l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8Z"
          className="fill-(--apricot)"
        />
      </svg>
      {word && (
        <span
          className={`font-(family-name:--font-display) text-[15px] leading-none font-bold tracking-[-0.02em] ${
            onDark ? 'text-(--on-night)' : 'text-(--ink)'
          } ${wordOnPhones ? '' : 'hidden sm:inline'}`}
        >
          Menu
          <span className={onDark ? 'text-(--late)' : 'text-(--pomegranate)'}>
            Labs
          </span>
        </span>
      )}
    </span>
  );
}
