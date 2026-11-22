import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditMode } from '@/editing/edit-mode';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));

const ownersActions = new Set([
  'staffDish.hide',
  'staffDish.show',
  'staffCategoryDish.move',
]);
const cooksActions = new Set(['staffDish.hide', 'staffDish.show']);

function setViewCookie(view: 'photos' | 'list' | null) {
  document.cookie =
    view === null ? 'menuView=; Max-Age=0; Path=/' : `menuView=${view}; Path=/`;
}

function renderMenu(allowed = ownersActions) {
  const fake = fakeApiClient();
  fake.staff.menus.find.mockResolvedValue(succeeded(staffMenu()));
  fake.pages.getLinks.mockResolvedValue(failed(404));
  fake.staff.categoryDishes.move.mockResolvedValue(succeeded(undefined));
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <EditMode
        page={{ kind: 'menu', slug: 'main' }}
        allowed={allowed}
        onDone={vi.fn()}
      />
    </WithApiClient>,
    'en',
  );
  return fake;
}

const dishNamed = async (name: string) =>
  (await screen.findByRole('heading', { level: 3, name })).closest(
    'article',
  ) as HTMLElement;

// jsdom measures nothing: each row stands 50 px under the one before it, so the keyboard's
// steps land on the next row, as on a screen.
function stubRowSizes() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const rows = [...document.querySelectorAll('[data-sortable-item]')];
      const row = this.closest('[data-sortable-item]');
      const top = Math.max(rows.indexOf(row as Element), 0) * 50;
      return {
        x: 0,
        y: top,
        top,
        left: 0,
        right: 300,
        bottom: top + 50,
        width: 300,
        height: 50,
        toJSON: () => ({}),
      } as DOMRect;
    },
  );
}

async function press(element: Element, code: string) {
  await act(async () => {
    fireEvent.keyDown(element, { code });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('the order of dishes', () => {
  afterEach(() => {
    setViewCookie(null);
    vi.restoreAllMocks();
  });

  describe('in the photo view', () => {
    beforeEach(() => setViewCookie('photos'));

    // AC2 — the photo view offers no drag and drop
    it('offers no drag, and closes each card with its place', async () => {
      renderMenu();
      const tan = await dishNamed('Tan');

      expect(
        screen.queryByRole('button', { name: 'Drag to move' }),
      ).not.toBeInTheDocument();
      expect(within(tan).getByRole('textbox', { name: 'Place' })).toHaveValue(
        '2',
      );
      expect(within(tan).getByText('of 2')).toBeInTheDocument();
    });

    // AC2 — the dish moves when "up" is pressed
    it('moves a dish up in its category', async () => {
      const fake = renderMenu();
      const tan = await dishNamed('Tan');

      await userEvent
        .setup()
        .click(within(tan).getByRole('button', { name: 'Move up' }));

      expect(fake.staff.categoryDishes.move).toHaveBeenCalledWith(
        'drinks',
        'tan',
        { sortOrder: 1 },
      );
      expect(fake.staff.menus.find).toHaveBeenCalledTimes(2);
    });

    // AC2, AC3 — the dish moves when its sort order is typed; AC4 — with no question
    it('moves a dish to the place typed, asking nothing', async () => {
      const fake = renderMenu();
      const water = await dishNamed('Mineral water');

      const user = userEvent.setup();
      const place = within(water).getByRole('textbox', { name: 'Place' });
      await user.clear(place);
      await user.type(place, '9{Enter}');

      expect(fake.staff.categoryDishes.move).toHaveBeenCalledWith(
        'drinks',
        'water',
        { sortOrder: 9 },
      );
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    it('says where dishes are dragged', async () => {
      renderMenu();

      expect(
        await screen.findByText(
          'Dishes are dragged in the list view. Here, type the place or use ↑ ↓.',
        ),
      ).toBeInTheDocument();
    });
  });

  describe('in the list view', () => {
    beforeEach(() => setViewCookie('list'));

    it('opens in the view the guest page was in, a grip on every row', async () => {
      renderMenu();
      await dishNamed('Tan');

      expect(
        screen.getAllByRole('button', { name: 'Drag to move' }),
      ).toHaveLength(3);
      expect(
        screen.queryByRole('textbox', { name: 'Place' }),
      ).not.toBeInTheDocument();
    });

    // AC2 — a dish dragged to another place moves there, in its category; AC4 — with no
    // question
    it('moves a dish dragged by its grip, asking nothing', async () => {
      stubRowSizes();
      const fake = renderMenu();
      const water = await dishNamed('Mineral water');
      const grip = within(water).getByRole('button', { name: 'Drag to move' });

      grip.focus();
      await press(grip, 'Space');
      await press(grip, 'ArrowDown');
      await press(grip, 'Space');

      expect(fake.staff.categoryDishes.move).toHaveBeenCalledWith(
        'drinks',
        'water',
        { sortOrder: 2 },
      );
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    it('marks a hidden dish in its row', async () => {
      renderMenu();
      const water = await dishNamed('Mineral water');

      expect(within(water).getByText('Hidden from guests')).toBeInTheDocument();
      expect(
        within(water).getByRole('button', { name: 'Show the dish' }),
      ).toBeInTheDocument();
    });

    it('gives a cook rows with no grip', async () => {
      renderMenu(cooksActions);
      await dishNamed('Tan');

      expect(
        screen.queryByRole('button', { name: 'Drag to move' }),
      ).not.toBeInTheDocument();
    });
  });

  it('switches the view and keeps it for the guest page', async () => {
    setViewCookie('photos');
    renderMenu();
    await dishNamed('Tan');

    await userEvent.setup().click(screen.getByRole('button', { name: 'List' }));

    expect(document.cookie).toContain('menuView=list');
    expect(
      screen.getAllByRole('button', { name: 'Drag to move' }),
    ).toHaveLength(3);
  });
});
