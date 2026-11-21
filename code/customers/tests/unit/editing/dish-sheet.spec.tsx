import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DishSheet, type DishSheetTarget } from '@/editing/dish-sheet';
import type { Language } from '@/language/languages';
import { WithApiClient } from '../../support/fake-browser-api';
import {
  failed,
  fakeApiClient,
  succeeded,
} from '../../support/fake-api-client';
import { renderWithTexts } from '../../support/render-with-texts';
import { staffMenu } from '../../support/staff-menu';

vi.mock('@/editing/go-to-address', () => ({ goToAddress: vi.fn() }));

const [breakfast] = staffMenu().categories;
const [omelette] = breakfast.dishes;

function renderSheet(target: DishSheetTarget, pageLanguage: Language = 'en') {
  const fake = fakeApiClient();
  fake.staff.dishes.getTexts.mockResolvedValue(
    succeeded({ texts: { hy: { name: 'Ձվածեղ', description: 'Երեք ձու' } } }),
  );
  for (const call of [
    fake.staff.dishes.saveTexts,
    fake.staff.dishes.setPrice,
    fake.staff.dishes.removeTexts,
  ]) {
    call.mockResolvedValue(succeeded(undefined));
  }
  fake.staff.dishes.create.mockResolvedValue(succeeded({ id: 'new-dish' }));
  const onSaved = vi.fn();
  renderWithTexts(
    <WithApiClient apiClient={fake.apiClient}>
      <DishSheet
        target={target}
        restaurantLanguage="hy"
        photoProportion={{ width: 16, height: 10 }}
        currencySign="֏"
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    </WithApiClient>,
    pageLanguage,
  );
  return { fake, onSaved };
}

/** Pasted, not typed key by key: the same change to the form, in a few events, not one per letter. */
async function fill(
  user: ReturnType<typeof userEvent.setup>,
  field: HTMLElement,
  text: string,
) {
  await user.click(field);
  await user.paste(text);
}

describe('DishSheet', () => {
  // AC4 — typed in the field's English tab: the page stays English, the Armenian name stays
  it('writes an English name from its own tab, leaving the Armenian one as it was', async () => {
    const { fake, onSaved } = renderSheet({ mode: 'edit', dish: omelette });
    const user = userEvent.setup();
    const name = await screen.findByRole('textbox', { name: 'Name' });
    await waitFor(() => expect(name).toHaveValue('Ձվածեղ'));

    await user.click(screen.getAllByRole('button', { name: 'EN' })[0]);
    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Omelette');
    await user.click(screen.getAllByRole('button', { name: 'ՀԱՅ' })[0]);
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Ձվածեղ');
    expect(document.documentElement.lang).not.toBe('hy');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.dishes.saveTexts).toHaveBeenCalledTimes(1);
    expect(fake.staff.dishes.saveTexts).toHaveBeenCalledWith(
      omelette.id,
      'en',
      { name: 'Omelette' },
    );
    expect(fake.staff.dishes.setPrice).not.toHaveBeenCalled();
  });

  it('changes the price alone', async () => {
    const { fake } = renderSheet({ mode: 'edit', dish: omelette });
    const user = userEvent.setup();
    const price = await screen.findByRole('textbox', { name: 'Price' });
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
        'Ձվածեղ',
      ),
    );

    await user.clear(price);
    await fill(user, price, '2000');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(fake.staff.dishes.setPrice).toHaveBeenCalledWith(omelette.id, {
        price: 2000,
      }),
    );
    expect(fake.staff.dishes.saveTexts).not.toHaveBeenCalled();
  });

  // AC2 — create a dish at the end of a category
  it('creates a dish in its category, in the restaurant’s language', async () => {
    const { fake, onSaved } = renderSheet({
      mode: 'create',
      category: breakfast,
    });
    const user = userEvent.setup();

    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Ձվածեղ');
    await fill(user, screen.getByRole('textbox', { name: 'Price' }), '1800');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.dishes.create).toHaveBeenCalledWith({
      name: 'Ձվածեղ',
      price: 1800,
      categoryId: 'breakfast',
    });
    expect(fake.staff.dishes.saveTexts).not.toHaveBeenCalled();
  });

  it('checks in the browser, sending nothing', async () => {
    const { fake } = renderSheet({ mode: 'create', category: breakfast });
    const user = userEvent.setup();

    await fill(user, screen.getByRole('textbox', { name: 'Price' }), '1.5');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Required')).toBeInTheDocument();
    expect(screen.getByText('A whole number, e.g. 1800')).toBeInTheDocument();
    expect(fake.staff.dishes.create).not.toHaveBeenCalled();
  });

  it('shows the API’s error under the field, in the language it was sent in', async () => {
    const { fake, onSaved } = renderSheet({ mode: 'edit', dish: omelette });
    fake.staff.dishes.saveTexts.mockResolvedValue({
      ...failed(400),
      fields: { name: ['invalidCharacters'] },
    });
    const user = userEvent.setup();
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
        'Ձվածեղ',
      ),
    );

    await user.click(screen.getAllByRole('button', { name: 'RU' })[0]);
    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Омлет');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(/Use Armenian, Russian or Latin letters/),
    ).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });

  // AC9 — an example in every field, in the page's language
  it('shows examples in the page’s language', async () => {
    renderSheet({ mode: 'create', category: breakfast }, 'ru');

    expect(
      await screen.findByPlaceholderText('Например, Омлет'),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(
        'Например, три яйца, сливочное масло, зелень',
      ),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText('1800')).toBeInTheDocument();
  });

  it('turns the name to the language whose error it holds, and lets it be left', async () => {
    renderSheet({ mode: 'create', category: breakfast });
    const user = userEvent.setup();

    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Ձվածեղ');
    await fill(user, screen.getByRole('textbox', { name: 'Price' }), '1800');
    await user.click(screen.getAllByRole('button', { name: 'RU' })[1]);
    await fill(
      user,
      screen.getByRole('textbox', { name: /Description/ }),
      'Три яйца',
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // The field is made again for each language, so it is looked up again each time.
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute(
        'lang',
        'ru',
      ),
    );
    expect(screen.getByText('Required')).toBeInTheDocument();

    // Another tab can still be looked at while the error is open.
    await user.click(screen.getAllByRole('button', { name: 'EN' })[0]);
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute(
      'lang',
      'en',
    );
  });

  it('shows a code it has no text for as "Something went wrong", never as a key', async () => {
    const { fake, onSaved } = renderSheet({
      mode: 'create',
      category: breakfast,
    });
    fake.staff.dishes.create.mockResolvedValue({
      ...failed(400),
      fields: { name: ['someNewRule'], price: ['max'] },
    });
    const user = userEvent.setup();

    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Ձվածեղ');
    await fill(user, screen.getByRole('textbox', { name: 'Price' }), '1800');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // The price's error under the price, and the one with no text above the buttons.
    expect(await screen.findByText('At most 10 000 000')).toBeInTheDocument();
    expect(
      screen.getByText('Something went wrong, try again'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/fieldErrors/)).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('shows a failure no field can show above the buttons', async () => {
    const { fake, onSaved } = renderSheet({
      mode: 'create',
      category: breakfast,
    });
    fake.staff.dishes.create.mockResolvedValue(failed(500));
    const user = userEvent.setup();

    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Ձվածեղ');
    await fill(user, screen.getByRole('textbox', { name: 'Price' }), '1800');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong',
    );
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('never creates the dish twice when a later call failed', async () => {
    const { fake, onSaved } = renderSheet({
      mode: 'create',
      category: breakfast,
    });
    fake.staff.dishes.saveTexts.mockResolvedValueOnce(failed(500));
    const user = userEvent.setup();

    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Ձվածեղ');
    await fill(user, screen.getByRole('textbox', { name: 'Price' }), '1800');
    await user.click(screen.getAllByRole('button', { name: 'EN' })[0]);
    await fill(user, screen.getByRole('textbox', { name: 'Name' }), 'Omelette');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong',
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fake.staff.dishes.create).toHaveBeenCalledTimes(1);
    expect(fake.staff.dishes.saveTexts).toHaveBeenLastCalledWith(
      'new-dish',
      'en',
      { name: 'Omelette' },
    );
  });
});
