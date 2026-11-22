import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AM, GB, RU } from 'country-flag-icons/react/3x2';
import {
  LanguageSelect,
  type LanguageOption,
} from '../../../src/ui/language-select';

const options: LanguageOption[] = [
  { value: 'hy', name: 'Հայերեն', flag: AM },
  { value: 'en', name: 'English', flag: GB },
  { value: 'ru', name: 'Русский', flag: RU },
];

// The flag — not the chevron or the check mark lucide draws in the same select.
function flagIn(element: Element) {
  return [...element.querySelectorAll('svg')].find(
    (svg) => !svg.classList.contains('lucide'),
  );
}

function renderLanguageSelect(value: string, onValueChange = vi.fn()) {
  render(
    <LanguageSelect
      value={value}
      onValueChange={onValueChange}
      label="Language"
      options={options}
    />,
  );
  return { user: userEvent.setup(), onValueChange };
}

describe('LanguageSelect', () => {
  // AC5 — the switcher both apps use
  it('shows the current language with its flag, named by the label', () => {
    renderLanguageSelect('ru');

    const switcher = screen.getByRole('combobox', { name: 'Language' });
    expect(switcher).toHaveTextContent('Русский');
    expect(flagIn(switcher)).toHaveAttribute('aria-hidden', 'true');
  });

  it('offers every language, each with a flag hidden from screen readers', async () => {
    const { user } = renderLanguageSelect('hy');

    await user.click(screen.getByRole('combobox', { name: 'Language' }));

    const offered = screen.getAllByRole('option');
    expect(offered.map((option) => option.textContent)).toEqual([
      'Հայերեն',
      'English',
      'Русский',
    ]);
    for (const option of offered) {
      expect(flagIn(option)).toHaveAttribute('aria-hidden', 'true');
    }
  });

  // AC5 — choosing a language is the app's to act on
  it('reports the language chosen', async () => {
    const { user, onValueChange } = renderLanguageSelect('hy');

    await user.click(screen.getByRole('combobox', { name: 'Language' }));
    await user.click(
      within(screen.getByRole('listbox')).getByRole('option', {
        name: 'English',
      }),
    );

    expect(onValueChange).toHaveBeenCalledWith('en');
  });

  // ML-0021 — the partner's landing page header has room for the flag alone
  it('shows the flag alone when asked, naming the language in the label', async () => {
    const onValueChange = vi.fn();
    render(
      <LanguageSelect
        value="ru"
        onValueChange={onValueChange}
        label="Language"
        options={options}
        display="flag"
      />,
    );

    const switcher = screen.getByRole('combobox', {
      name: 'Language: Русский',
    });
    expect(switcher).not.toHaveTextContent('Русский');
    expect(flagIn(switcher)).toHaveAttribute('aria-hidden', 'true');

    await userEvent.setup().click(switcher);
    await userEvent
      .setup()
      .click(screen.getByRole('option', { name: 'English' }));
    expect(onValueChange).toHaveBeenCalledWith('en');
  });
});
