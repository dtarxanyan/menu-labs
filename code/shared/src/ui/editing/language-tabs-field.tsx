import { cn } from 'cn';
import type { ReactNode } from 'react';

/** One language of a field: its short name, whether it has text yet. */
export type FieldLanguage = { code: string; short: string; filled: boolean };

/**
 * A text field with its own language tabs — ՀԱՅ / EN / RU, a dot on each that has text —
 * unrelated to the page's language (SPEC-0002, FR8). It only presents: the app gives the
 * input for the current language and keeps the texts.
 */
export function LanguageTabsField({
  label,
  inputId,
  languages,
  currentLanguage,
  onLanguageChange,
  languagesLabel,
  hint,
  error,
  children,
}: {
  label: string;
  /** The input's id, so the label names it. */
  inputId: string;
  languages: FieldLanguage[];
  currentLanguage: string;
  onLanguageChange: (code: string) => void;
  /** The tabs' name for a screen reader: "Language of the name". */
  languagesLabel: string;
  hint?: string;
  error?: string;
  /** The input or textarea of the current language. */
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold">
          {label}
        </label>
        <div
          role="group"
          aria-label={languagesLabel}
          className="flex gap-0.5 rounded-full bg-muted p-0.5"
        >
          {languages.map(({ code, short, filled }) => (
            <button
              key={code}
              type="button"
              aria-pressed={code === currentLanguage}
              onClick={() => onLanguageChange(code)}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold',
                code === currentLanguage
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'size-1.5 rounded-full border-[1.5px] border-current',
                  filled && 'bg-current',
                )}
              />
              {short}
            </button>
          ))}
        </div>
      </div>
      {children}
      {hint && (
        <span className="text-[13px] text-muted-foreground">{hint}</span>
      )}
      {error && (
        <span role="alert" className="text-[13px] font-medium text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
