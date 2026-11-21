import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MenuSheet, type MenuSheetTarget } from '@/editing/menu-sheet';
import { WithApiClient } from '../../support/fake-browser-api';
import { fakeApiClient, succeeded } from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';

vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));

function renderSheet(target: MenuSheetTarget) {
  const fake = fakeApiClient();
  fake.staff.menus.getTexts.mockResolvedValue(
    succeeded({
      texts: {
        hy: { name: 'Հիմնական մենյու', description: null },
        en: { name: 'Main menu', description: null },
      },
    }),
  );
  fake.staff.menus.saveTexts.mockResolvedValue(succeeded(undefined));
  fake.staff.menus.removeTexts.mockResolvedValue(succeeded(undefined));
  fake.staff.menus.create.mockResolvedValue(
    succeeded({ id: 'bar', slug: 'bar' }),
  );
  const onSaved = vi.fn();
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <MenuSheet
        target={target}
        restaurantLanguage="hy"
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

const nameField = () => screen.getByRole('textbox', { name: 'Name' });

describe('MenuSheet', () => {
  // AC2 — "+ Menu": created in the restaurant's language, the others written after
  it('creates a menu in the restaurant’s language, then writes the other languages', async () => {
    const { fake, onSaved } = renderSheet({ mode: 'create' });
    const user = userEvent.setup();

    await fill(user, nameField(), 'Բար');
    await user.click(screen.getAllByRole('button', { name: 'RU' })[0]);
    await fill(user, nameField(), 'Бар');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.menus.create).toHaveBeenCalledWith({ name: 'Բար' });
    expect(fake.staff.menus.saveTexts).toHaveBeenCalledTimes(1);
    expect(fake.staff.menus.saveTexts).toHaveBeenCalledWith('bar', 'ru', {
      name: 'Бар',
    });
  });

  it('says a new menu’s address is made from its name', async () => {
    renderSheet({ mode: 'create' });

    expect(
      screen.getByText(/The menu's address is made from its name/),
    ).toBeInTheDocument();
  });

  it('writes only the language changed in a menu there is, with no word on its address', async () => {
    const { fake, onSaved } = renderSheet({ mode: 'edit', menuId: 'main' });
    const user = userEvent.setup();
    await waitFor(() => expect(nameField()).toHaveValue('Հիմնական մենյու'));
    expect(
      screen.queryByText(/The menu's address is made from its name/),
    ).toBeNull();

    await user.click(screen.getAllByRole('button', { name: 'EN' })[0]);
    await user.clear(nameField());
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.menus.removeTexts).toHaveBeenCalledWith('main', 'en');
    expect(fake.staff.menus.saveTexts).not.toHaveBeenCalled();
  });

  it('keeps the signs of a dish out of a menu’s name', async () => {
    const { fake } = renderSheet({ mode: 'create' });
    const user = userEvent.setup();

    await fill(user, nameField(), 'Բար 1/2');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(/Use Armenian, Russian or Latin letters/),
    ).toBeInTheDocument();
    expect(fake.staff.menus.create).not.toHaveBeenCalled();
  });

  // Two menus created at the same moment took the same address (ML-0015)
  it('says when another menu took the address just now', async () => {
    const { fake, onSaved } = renderSheet({ mode: 'create' });
    fake.staff.menus.create.mockResolvedValue({
      outcome: 'error',
      statusCode: 409,
      message: 'menuAddressTaken',
    });
    const user = userEvent.setup();

    await fill(user, nameField(), 'Բար');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Another menu took this address just now. Save again.',
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  // AC9 — an example in every field, in the page's language
  it('shows examples in the page’s language', () => {
    renderSheet({ mode: 'create' });

    expect(screen.getByPlaceholderText('e.g. Bar')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('e.g. Cocktails and snacks'),
    ).toBeInTheDocument();
  });
});
