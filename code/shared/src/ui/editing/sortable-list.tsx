import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { createContext, type ReactNode } from 'react';

/** What a screen reader hears while an item is dragged — the app's own words. */
export type SortableListLabels = {
  /** The grip's name: "Drag to move". */
  grip: string;
  /** Read when the grip is reached: "Press Space, move with the arrows, Space again". */
  instructions: string;
  pickedUp: (place: number) => string;
  movedTo: (place: number) => string;
  droppedAt: (place: number) => string;
  cancelled: string;
};

/** What the grip of one item needs from the list it stands in. */
export type SortableGripBinding = Pick<
  ReturnType<typeof useSortable>,
  'attributes' | 'listeners' | 'setActivatorNodeRef'
> & { label: string };

/**
 * Hands each item's grip to `SortableGrip`, wherever the item keeps it — a row's front, a
 * card's order strip — so the list need not know how its items are drawn.
 */
export const SortableGripContext = createContext<SortableGripBinding | null>(
  null,
);

/**
 * A list whose items are dragged by their grip (`SortableGrip`, put anywhere inside an
 * item) — by a finger, a mouse or the keyboard — while the others slide apart to show where
 * the item will land (ML-0020 planning, agreed on the mock-up). It only moves the items on
 * screen; the place an item is dropped at goes to `onMove`, from 1, and the app decides
 * what to do with it.
 */
export function SortableList({
  items,
  labels,
  onMove,
}: {
  items: { id: string; content: ReactNode }[];
  labels: SortableListLabels;
  onMove: (id: string, sortOrder: number) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const ids = items.map((item) => item.id);
  const placeOf = (id: string | number) => ids.indexOf(String(id)) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => labels.pickedUp(placeOf(active.id)),
    onDragOver: ({ over }) =>
      over ? labels.movedTo(placeOf(over.id)) : undefined,
    onDragEnd: ({ over }) =>
      over ? labels.droppedAt(placeOf(over.id)) : labels.cancelled,
    onDragCancel: () => labels.cancelled,
  };

  const finish = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) {
      onMove(String(active.id), placeOf(over.id));
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={finish}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: labels.instructions },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {items.map((item) => (
          <SortableItem key={item.id} id={item.id} gripLabel={labels.grip}>
            {item.content}
          </SortableItem>
        ))}
      </SortableContext>
    </DndContext>
  );
}

function SortableItem({
  id,
  gripLabel,
  children,
}: {
  id: string;
  gripLabel: string;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });
  return (
    <SortableGripContext.Provider
      value={{ attributes, listeners, setActivatorNodeRef, label: gripLabel }}
    >
      <div
        ref={setNodeRef}
        data-sortable-item={id}
        style={{ transform: CSS.Translate.toString(transform), transition }}
        className={
          isDragging ? 'relative z-20 bg-background shadow-xl' : undefined
        }
      >
        {children}
      </div>
    </SortableGripContext.Provider>
  );
}
