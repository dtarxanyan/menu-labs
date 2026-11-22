import { ArrowUpDown } from 'lucide-react';

const pillIcons = { order: ArrowUpDown };

/** A round-ended button of edit mode's tools row, with its drawing: "↕ Order of categories". */
export function PillButton({
  icon,
  label,
  onClick,
}: {
  icon: keyof typeof pillIcons;
  label: string;
  onClick: () => void;
}) {
  const Icon = pillIcons[icon];
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-2 text-[13px] font-semibold"
    >
      <Icon aria-hidden="true" className="size-4" />
      {label}
    </button>
  );
}
