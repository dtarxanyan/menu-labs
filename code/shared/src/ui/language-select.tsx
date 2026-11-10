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
 * their names and flags, and decides what choosing one does (ADR-0020).
 */
export function LanguageSelect({
  value,
  onValueChange,
  label,
  options,
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  options: LanguageOption[];
}) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger aria-label={label} className="w-36">
        <SelectValue />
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
