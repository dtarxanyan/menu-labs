import { Eye, EyeOff, Pencil } from 'lucide-react';

/** One round tool on a card or a cover: hide, show or edit, named for a screen reader. */
export type ItemTool = {
  kind: 'hide' | 'show' | 'edit';
  label: string;
  onClick: () => void;
};

const toolIcons = { hide: Eye, show: EyeOff, edit: Pencil };

/**
 * The round glass tools in an item's top corner (ML-0019 planning). 👁 shows the item is
 * seen now and hides it; the crossed eye shows it is hidden and shows it again. The item
 * it sits on is positioned for it.
 */
export function ItemTools({
  tools,
  placement = 'corner',
}: {
  tools: ItemTool[];
  /** In the item's top corner, over its photo; or in the row, as in a list. */
  placement?: 'corner' | 'inline';
}) {
  if (tools.length === 0) {
    return null;
  }
  return (
    <div
      className={
        placement === 'corner'
          ? 'absolute top-2.5 right-2.5 z-20 flex gap-1.5'
          : 'flex shrink-0 gap-1.5'
      }
    >
      {tools.map(({ kind, label, onClick }) => {
        const Icon = toolIcons[kind];
        return (
          <button
            key={kind}
            type="button"
            aria-label={label}
            onClick={onClick}
            className="grid size-[38px] place-items-center rounded-full border bg-background/80 shadow-md backdrop-blur-md"
          >
            <Icon aria-hidden="true" className="size-[18px]" />
          </button>
        );
      })}
    </div>
  );
}
