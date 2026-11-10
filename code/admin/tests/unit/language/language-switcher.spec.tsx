import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageSwitcher } from '@/language/language-switcher';
import {
  rememberedLanguage,
  renderInAdmin,
} from '../../support/render-in-admin';

// The flag — not the chevron or the check mark lucide draws in the same select.
function flagIn(element: Element) {
  return [...element.querySelectorAll('svg')].find(
    (svg) => !svg.classList.contains('lucide'),
  );
}

describe('LanguageSwitcher', () => {
  afterEach(() => {
    rememberedLanguage(undefined);
  });

  // AC5 — opened for the first time, the admin is in Armenian
  it('is in Armenian when no language is remembered', () => {
    rememberedLanguage(undefined);
    renderInAdmin(<LanguageSwitcher />);

    expect(screen.getByRole('combobox', { name: 'Լեզու' })).toHaveTextContent(
      'Հայերեն',
    );
    expect(document.documentElement.lang).toBe('hy');
  });

  // AC5 — English chosen, the admin switches at once and stays so on the next visit
  it('switches at once and remembers the choice', async () => {
    rememberedLanguage(undefined);
    const user = userEvent.setup();
    renderInAdmin(<LanguageSwitcher />);

    await user.click(screen.getByRole('combobox', { name: 'Լեզու' }));
    await user.click(screen.getByRole('option', { name: 'English' }));

    expect(
      screen.getByRole('combobox', { name: 'Language' }),
    ).toHaveTextContent('English');
    expect(document.documentElement.lang).toBe('en');
    expect(document.cookie).toContain('language=en');
  });

  // AC5 — the next visit
  it('starts in the language remembered', () => {
    rememberedLanguage('ru');
    renderInAdmin(<LanguageSwitcher />);

    expect(screen.getByRole('combobox', { name: 'Язык' })).toHaveTextContent(
      'Русский',
    );
  });

  it('puts a flag beside every language, hidden from screen readers', async () => {
    rememberedLanguage('en');
    const user = userEvent.setup();
    renderInAdmin(<LanguageSwitcher />);

    await user.click(screen.getByRole('combobox', { name: 'Language' }));

    const options = within(screen.getByRole('listbox')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'Հայերեն',
      'English',
      'Русский',
    ]);
    for (const option of options) {
      expect(flagIn(option)).toHaveAttribute('aria-hidden', 'true');
    }
  });
});
