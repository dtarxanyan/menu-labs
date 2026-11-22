import { GripVertical } from 'lucide-react';
import { useContext } from 'react';
import { SortableGripContext } from '@menu-labs/shared/ui/editing/sortable-list';

/**
 * The grip ⠿ an item of a `SortableList` is dragged by. Put anywhere inside the item; out
 * of a list it draws nothing. It takes the touch, so the page does not scroll under a
 * dragging finger and no long press is needed (ML-0020 planning).
 */
export function SortableGrip() {
  const binding = useContext(SortableGripContext);
  if (!binding) {
    return null;
  }
  const { attributes, listeners, setActivatorNodeRef, label } = binding;
  return (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={label}
      className="grid h-10 w-[34px] shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted-foreground select-none hover:bg-muted hover:text-foreground active:cursor-grabbing"
    >
      <GripVertical aria-hidden="true" className="size-[18px]" />
    </button>
  );
}
