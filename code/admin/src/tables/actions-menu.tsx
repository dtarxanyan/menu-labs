import { Button } from '@menu-labs/shared/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@menu-labs/shared/ui/components/dropdown-menu';
import { Ellipsis } from 'lucide-react';

export type Action = {
  label: string;
  onSelect: () => void;
  /** Red, for an action that takes something away. */
  destructive?: boolean;
};

/** An area's or a table's "⋯": its actions, one tap away on a phone too. */
export function ActionsMenu({
  label,
  actions,
}: {
  label: string;
  actions: Action[];
}) {
  return (
    // Not modal: a dialog opened from an item would otherwise find the page still
    // blocked by the menu's own lock (Radix), and take no clicks.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          className="size-11"
        >
          <Ellipsis aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.label}
            variant={action.destructive ? 'destructive' : 'default'}
            onSelect={action.onSelect}
            className="h-10"
          >
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
