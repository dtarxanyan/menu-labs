/** A waiter with a bow tie: lucide has no waiter. Drawn as lucide draws, to sit beside it. */
export function WaiterIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="6.5" r="3" />
      <path d="M5.5 21v-2.5a6.5 6.5 0 0 1 13 0V21" />
      <path d="M9.8 14.3 12 15.6l2.2-1.3v2.6L12 15.6l-2.2 1.3Z" />
    </svg>
  );
}
