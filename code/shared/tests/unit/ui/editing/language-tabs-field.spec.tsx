import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageTabsField } from '../../../../src/ui/editing/language-tabs-field';

const languages = [
  { code: 'hy', short: 'ՀԱՅ', filled: true },
  { code: 'en', short: 'EN', filled: false },
  { code: 'ru', short: 'RU', filled: true },
];

describe('LanguageTabsField', () => {
  // AC4 — the field's own language, not the page's
  it('marks the current language and reports another chosen', async () => {
    const choose = vi.fn();
    render(
      <LanguageTabsField
        label="Название"
        inputId="dish-name"
        languages={languages}
        currentLanguage="hy"
        onLanguageChange={choose}
        languagesLabel="Язык названия"
      >
        <input id="dish-name" />
      </LanguageTabsField>,
    );

    expect(screen.getByRole('button', { name: 'ՀԱՅ' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(
      screen.getByRole('textbox', { name: 'Название' }),
    ).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'EN' }));
    expect(choose).toHaveBeenCalledWith('en');
  });

  it('dots the languages that have text', () => {
    const { container } = render(
      <LanguageTabsField
        label="Название"
        inputId="dish-name"
        languages={languages}
        currentLanguage="hy"
        onLanguageChange={vi.fn()}
        languagesLabel="Язык названия"
      >
        <input id="dish-name" />
      </LanguageTabsField>,
    );

    const dots = [...container.querySelectorAll('button span')];
    expect(dots.map((dot) => dot.classList.contains('bg-current'))).toEqual([
      true,
      false,
      true,
    ]);
  });

  it('shows the error under the field', () => {
    render(
      <LanguageTabsField
        label="Название"
        inputId="dish-name"
        languages={languages}
        currentLanguage="hy"
        onLanguageChange={vi.fn()}
        languagesLabel="Язык названия"
        error="Нужно название на армянском"
      >
        <input id="dish-name" />
      </LanguageTabsField>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Нужно название на армянском',
    );
  });
});
