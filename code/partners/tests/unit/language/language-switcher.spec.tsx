import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageSwitcher } from '@/language/language-switcher';
import { languageCookieLifetimeSeconds } from '@/language/languages';
import { renderWithTexts } from '../../support/render-with-texts';

const refreshPage = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshPage }),
}));

// The flag — not the chevron or the check mark lucide draws in the same select.
function flagIn(element: Element) {
  return [...element.querySelectorAll('svg')].find(
    (svg) => !svg.classList.contains('lucide'),
  );
}

describe('LanguageSwitcher', () => {
  let writtenCookies: string[];

  beforeEach(() => {
    writtenCookies = [];
    vi.spyOn(document, 'cookie', 'set').mockImplementation((cookie) => {
      writtenCookies.push(cookie);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    refreshPage.mockReset();
  });

  // AC4 — the page renders in Armenian, and the switcher says so
  it('shows the current language, named in itself', () => {
    renderWithTexts(<LanguageSwitcher />, 'hy');

    expect(screen.getByRole('combobox', { name: 'Լեզու' })).toHaveTextContent(
      'Հայերեն',
    );
  });

  // AC4 — choosing English switches the page and remembers it
  it('remembers the chosen language for 400 days and renders the page again', async () => {
    const user = userEvent.setup();
    renderWithTexts(<LanguageSwitcher />, 'hy');

    await user.click(screen.getByRole('combobox', { name: 'Լեզու' }));
    await user.click(screen.getByRole('option', { name: 'English' }));

    expect(writtenCookies).toEqual([
      `language=en; Path=/; Max-Age=${languageCookieLifetimeSeconds}; SameSite=Lax`,
    ]);
    expect(refreshPage).toHaveBeenCalledTimes(1);
  });

  it('shows the current language’s flag beside its name', () => {
    renderWithTexts(<LanguageSwitcher />, 'ru');

    const switcher = screen.getByRole('combobox', { name: 'Язык' });
    expect(flagIn(switcher)).toBeInTheDocument();
  });

  it('puts a flag beside every language, hidden from screen readers', async () => {
    const user = userEvent.setup();
    renderWithTexts(<LanguageSwitcher />, 'en');

    await user.click(screen.getByRole('combobox', { name: 'Language' }));

    const options = within(screen.getByRole('listbox')).getAllByRole('option');
    expect(options).toHaveLength(3);
    for (const option of options) {
      expect(flagIn(option)).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('offers exactly Armenian, English and Russian', async () => {
    const user = userEvent.setup();
    renderWithTexts(<LanguageSwitcher />, 'en');

    await user.click(screen.getByRole('combobox', { name: 'Language' }));

    expect(
      screen.getAllByRole('option').map((option) => option.textContent),
    ).toEqual(['Հայերեն', 'English', 'Русский']);
  });
});
