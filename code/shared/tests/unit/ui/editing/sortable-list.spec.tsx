import { act, fireEvent, render, screen } from '@testing-library/react';
import { SortableGrip } from '../../../../src/ui/editing/sortable-grip';
import { SortableList } from '../../../../src/ui/editing/sortable-list';

const labels = {
  grip: 'Перетащить',
  instructions: 'Пробел — взять, стрелки — двигать, пробел — положить',
  pickedUp: (place: number) => `Взято, место ${place}`,
  movedTo: (place: number) => `Место ${place}`,
  droppedAt: (place: number) => `Положено на место ${place}`,
  cancelled: 'Отменено',
};

const rowHeight = 50;

// jsdom measures nothing: each row stands 50 px under the one before it, so the keyboard's
// steps land on the next row, as on a screen.
function stubRowSizes() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const row = this.closest('[data-sortable-item]');
      const rows = [...document.querySelectorAll('[data-sortable-item]')];
      const top = Math.max(rows.indexOf(row as Element), 0) * rowHeight;
      return {
        x: 0,
        y: top,
        top,
        left: 0,
        right: 300,
        bottom: top + rowHeight,
        width: 300,
        height: rowHeight,
        toJSON: () => ({}),
      } as DOMRect;
    },
  );
}

function renderList(onMove = vi.fn()) {
  render(
    <SortableList
      labels={labels}
      onMove={onMove}
      items={['Омлет', 'Блины', 'Сырная тарелка'].map((name) => ({
        id: name,
        content: (
          <div>
            <SortableGrip />
            {name}
          </div>
        ),
      }))}
    />,
  );
  return onMove;
}

async function press(element: Element, code: string) {
  await act(async () => {
    fireEvent.keyDown(element, { code });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('SortableList', () => {
  beforeEach(stubRowSizes);
  afterEach(() => vi.restoreAllMocks());

  it('gives every item its grip, named for a screen reader', () => {
    renderList();

    expect(screen.getAllByRole('button', { name: 'Перетащить' })).toHaveLength(
      3,
    );
  });

  // AC2 — a dish dragged to another place moves there: the place it is dropped at goes to
  // the app, from 1
  it('tells where an item was dropped', async () => {
    const onMove = renderList();
    const [firstGrip] = screen.getAllByRole('button', { name: 'Перетащить' });

    firstGrip.focus();
    await press(firstGrip, 'Space');
    await press(firstGrip, 'ArrowDown');
    await press(firstGrip, 'ArrowDown');
    await press(firstGrip, 'Space');

    expect(onMove).toHaveBeenCalledWith('Омлет', 3);
  });

  it('tells nothing when the item is put back where it was, or the drag is cancelled', async () => {
    const onMove = renderList();
    const [, secondGrip] = screen.getAllByRole('button', {
      name: 'Перетащить',
    });

    secondGrip.focus();
    await press(secondGrip, 'Space');
    await press(secondGrip, 'Space');
    await press(secondGrip, 'Space');
    await press(secondGrip, 'ArrowDown');
    await press(secondGrip, 'Escape');

    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('SortableGrip', () => {
  it('draws nothing outside a list', () => {
    const { container } = render(<SortableGrip />);

    expect(container).toBeEmptyDOMElement();
  });
});
