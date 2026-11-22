'use client';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@menu-labs/shared/ui/components/select';
import type { ComponentType } from 'react';

/** A language to choose: its code, its name in itself, and its flag. */
export type LanguageOption = {
  value: string;
  name: string;
  flag: ComponentType<{ className?: string; 'aria-hidden'?: 'true' }>;
};

/**
 * The language picker every app shows. It only presents: the app gives the languages,
 * their names and flags, and decides what choosing one does (ADR-0020). Closed, it shows
 * the current language's flag and name — or, where room is short, its flag alone
 * (`display="flag"`, the partner's landing page header, ML-0021).
 */
export function LanguageSelect({
  value,
  onValueChange,
  label,
  options,
  display = 'name',
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  options: LanguageOption[];
  display?: 'name' | 'flag';
}) {
  const current = options.find((option) => option.value === value);
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        // With the flag alone, the label also names the language, for a screen reader.
        aria-label={
          display === 'flag' && current ? `${label}: ${current.name}` : label
        }
        className={display === 'flag' ? 'w-auto rounded-full' : 'w-36'}
      >
        {display === 'flag' && current ? (
          <SelectValue>
            <current.flag
              aria-hidden="true"
              className="h-4 w-[22px] shrink-0 rounded-[4px]"
            />
          </SelectValue>
        ) : (
          <SelectValue />
        )}
      </SelectTrigger>
      <SelectContent>
        {options.map(({ value: optionValue, name, flag: Flag }) => (
          <SelectItem key={optionValue} value={optionValue}>
            {/* Hidden from screen readers: the name beside it already says the language. */}
            <Flag
              aria-hidden="true"
              className="h-3 w-[18px] shrink-0 rounded-[2px]"
            />
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
