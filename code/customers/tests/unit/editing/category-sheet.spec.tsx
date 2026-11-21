import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  CategorySheet,
  type CategorySheetTarget,
} from '@/editing/category-sheet';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));

// Breakfast: shown, 08:00–12:00 everywhere, shown in Main with no window of its own.
const [breakfast] = staffMenu().categories;
const everyAction = new Set([
  'staffCategory.hide',
  'staffCategory.setTimeWindow',
  'staffMenuCategory.hide',
  'staffMenuCategory.setTimeWindow',
]);

function renderSheet(
  target: CategorySheetTarget,
  allowed: ReadonlySet<string> = everyAction,
) {
  const fake = fakeApiClient();
  fake.staff.categories.getTexts.mockResolvedValue(
    succeeded({ texts: { hy: { name: 'Նախաճաշ', description: null } } }),
  );
  for (const call of [
    fake.staff.categories.saveTexts,
    fake.staff.categories.show,
    fake.staff.categories.hide,
    fake.staff.categories.setTimeWindow,
    fake.staff.categories.clearTimeWindow,
    fake.staff.menuCategories.show,
    fake.staff.menuCategories.hide,
    fake.staff.menuCategories.setTimeWindow,
    fake.staff.menuCategories.clearTimeWindow,
  ]) {
    call.mockResolvedValue(succeeded(undefined));
  }
  fake.staff.categories.create.mockResolvedValue(
    succeeded({ id: 'new-category' }),
  );
  const onSaved = vi.fn();
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <CategorySheet
        target={target}
        menuId="main"
        restaurantLanguage="hy"
        photoProportion={{ width: 16, height: 10 }}
        allowed={allowed}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    </WithApiClient>,
    'en',
  );
  return { fake, onSaved };
}

/** Pasted, not typed key by key: the same change to the form, in a few events. */
async function fill(
  user: ReturnType<typeof userEvent.setup>,
  field: HTMLElement,
  text: string,
) {
  await user.click(field);
  await user.paste(text);
}

async function textsRead() {
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Նախաճաշ',
    ),
  );
}

const group = (name: string) => screen.getByRole('group', { name });
const setTime = (inGroup: string, end: 'From' | 'To', time: string) =>
  fireEvent.change(within(group(inGroup)).getByLabelText(end), {
    target: { value: time },
  });

describe('CategorySheet', () => {
  it('hides the category everywhere, sending that alone', async () => {
    const { fake, onSaved } = renderSheet({
      mode: 'edit',
      category: breakfast,
    });
    const user = userEvent.setup();
    await textsRead();

    await user.click(screen.getByRole('switch', { name: /Shown to guests/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.categories.hide).toHaveBeenCalledWith('breakfast');
    expect(fake.staff.categories.saveTexts).not.toHaveBeenCalled();
    expect(fake.staff.categories.setTimeWindow).not.toHaveBeenCalled();
    expect(fake.staff.menuCategories.hide).not.toHaveBeenCalled();
  });

  it('sets a window across midnight', async () => {
    const { fake, onSaved } = renderSheet({
      mode: 'edit',
      category: breakfast,
    });
    const user = userEvent.setup();
    await textsRead();

    setTime('Everywhere', 'From', '22:00');
    setTime('Everywhere', 'To', '02:00');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.categories.setTimeWindow).toHaveBeenCalledWith(
      'breakfast',
      { startsAt: '22:00', endsAt: '02:00' },
    );
  });

  it('clears the window: all day', async () => {
    const { fake } = renderSheet({ mode: 'edit', category: breakfast });
    const user = userEvent.setup();
    await textsRead();

    await user.click(
      within(group('Everywhere')).getByRole('switch', { name: /Time shown/ }),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(fake.staff.categories.clearTimeWindow).toHaveBeenCalledWith(
        'breakfast',
      ),
    );
  });

  it('hides it in this menu, and gives it a window here', async () => {
    const { fake, onSaved } = renderSheet({
      mode: 'edit',
      category: breakfast,
    });
    const user = userEvent.setup();
    await textsRead();

    await user.click(
      screen.getByRole('switch', { name: /Shown in this menu/ }),
    );
    await user.click(
      screen.getByRole('switch', { name: /Time shown in this menu/ }),
    );
    setTime('In this menu only', 'From', '18:00');
    setTime('In this menu only', 'To', '23:00');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.menuCategories.hide).toHaveBeenCalledWith(
      'main',
      'breakfast',
    );
    expect(fake.staff.menuCategories.setTimeWindow).toHaveBeenCalledWith(
      'main',
      'breakfast',
      { startsAt: '18:00', endsAt: '23:00' },
    );
    expect(fake.staff.categories.hide).not.toHaveBeenCalled();
    expect(fake.staff.categories.setTimeWindow).not.toHaveBeenCalled();
  });

  it('refuses an end equal to the start, sending nothing', async () => {
    const { fake } = renderSheet({ mode: 'edit', category: breakfast });
    const user = userEvent.setup();
    await textsRead();

    setTime('Everywhere', 'To', '08:00');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('The end cannot be the start'),
    ).toBeInTheDocument();
    expect(fake.staff.categories.setTimeWindow).not.toHaveBeenCalled();
  });

  it('shows the API’s error under its window', async () => {
    const { fake, onSaved } = renderSheet({
      mode: 'edit',
      category: breakfast,
    });
    fake.staff.categories.setTimeWindow.mockResolvedValue({
      ...failed(400),
      fields: { endsAt: ['sameAsStart'] },
    });
    const user = userEvent.setup();
    await textsRead();

    setTime('Everywhere', 'To', '13:00');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await within(group('Everywhere')).findByText(
        'The end cannot be the start',
      ),
    ).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });

  // AC2 — create a category at the end of a menu
  it('creates a category in this menu, then sends what differs from the defaults', async () => {
    const { fake, onSaved } = renderSheet({ mode: 'create' });
    const user = userEvent.setup();

    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Աղցաններ');
    await user.click(screen.getByRole('switch', { name: /Shown to guests/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.categories.create).toHaveBeenCalledWith({
      name: 'Աղցաններ',
      menuId: 'main',
    });
    expect(fake.staff.categories.hide).toHaveBeenCalledWith('new-category');
    expect(fake.staff.categories.setTimeWindow).not.toHaveBeenCalled();
    expect(fake.staff.menuCategories.hide).not.toHaveBeenCalled();
  });

  // AC9 — an example in every field, in the page's language
  it('shows examples in the page’s language', () => {
    renderSheet({ mode: 'create' });

    expect(screen.getByPlaceholderText('e.g. Salads')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('e.g. Fresh, every day'),
    ).toBeInTheDocument();
  });

  it('leaves out the settings the person may not change', () => {
    renderSheet({ mode: 'create' }, new Set(['staffCategory.hide']));

    expect(
      screen.getByRole('switch', { name: /Shown to guests/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: /Time shown/ })).toBeNull();
    expect(
      screen.queryByRole('group', { name: 'In this menu only' }),
    ).toBeNull();
  });
});
