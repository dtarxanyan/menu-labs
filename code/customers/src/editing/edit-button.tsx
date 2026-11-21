'use client';

import { StartEditButton } from '@menu-labs/shared/ui/editing/start-edit-button';
import { useTranslations } from 'next-intl';
import { useEditMode } from './edit-mode-host';

/** "Edit" beside the language switcher — only for a person who may edit here (FR19). */
export function EditButton() {
  const translate = useTranslations('editing');
  const { access, startEditing } = useEditMode();
  if (!access) {
    return null;
  }
  return <StartEditButton label={translate('edit')} onClick={startEditing} />;
}
