'use client';

import { useTranslations } from 'next-intl';
import { useCurrentSpot } from '@/spot/current-spot-context';

/** "Table 8" in the page's language, for the header — nothing with no table (FR20, FR12a). */
export function CurrentTable() {
  const translate = useTranslations('common');
  const currentSpot = useCurrentSpot();
  return currentSpot && translate('tableName', { number: currentSpot.number });
}
