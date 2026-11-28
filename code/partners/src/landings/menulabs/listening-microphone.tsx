/** The delays that make the level bars move out of step, as a voice does. */
const levelDelays = [0, 0.15, 0.3, 0.15, 0.45, 0.3, 0.15, 0.3, 0.45];

/**
 * A microphone listening, as the voice demos show it: a pomegranate disc that sends out
 * rings while it hears, and level bars beside it. `size` fits it to where it
 * sits — the owner's phone (`large`, nine pomegranate bars) or the kitchen's voice bar
 * (`small`, seven apricot bars).
 */
export function ListeningMicrophone({
  listening,
  size,
}: {
  listening: boolean;
  size: 'large' | 'small';
}) {
  const large = size === 'large';
  return (
    <>
      <span
        aria-hidden="true"
        className={`relative grid flex-none place-items-center rounded-full bg-(--pomegranate) ${large ? 'size-12' : 'size-10'}`}
      >
        {listening &&
          [0, 0.8].map((delay) => (
            <span
              key={delay}
              className="absolute inset-0 animate-[menulabs-halo_1.6s_ease-out_infinite] rounded-full bg-(--pomegranate) opacity-0"
              style={{ animationDelay: `${delay}s` }}
            />
          ))}
        <svg
          viewBox="0 0 24 24"
          className={`relative z-[1] fill-none stroke-(--paper) stroke-[1.9] ${large ? 'size-[22px]' : 'size-[19px]'}`}
          strokeLinecap="round"
        >
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
        </svg>
      </span>
      <span
        aria-hidden="true"
        className={`flex items-center gap-[3px] ${large ? 'h-9' : 'h-7'}`}
      >
        {levelDelays.slice(0, large ? 9 : 7).map((delay, bar) => (
          <i
            key={bar}
            className={`h-1.5 w-1 rounded-[2px] ${large ? 'bg-(--pomegranate) opacity-85' : 'bg-(--apricot)'} ${
              listening
                ? 'animate-[menulabs-level_0.9s_ease-in-out_infinite]'
                : ''
            }`}
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
      </span>
    </>
  );
}
