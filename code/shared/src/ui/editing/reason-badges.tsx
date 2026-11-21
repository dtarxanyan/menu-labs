/**
 * Small marks of why a guest does not see something, beyond the one its veil draws — or
 * all of them where there is no photo to veil.
 */
export function ReasonBadges({ texts }: { texts: string[] }) {
  if (texts.length === 0) {
    return null;
  }
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {texts.map((text) => (
        <span
          key={text}
          className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
        >
          {text}
        </span>
      ))}
    </div>
  );
}
