'use client';

import { useEffect, useState } from 'react';
import { useApiClient } from '@/api/api-client-context';

/**
 * What the person may edit here, by action name (`staffDish.hide`), or null for nobody —
 * a guest, no sign-in, a 401 or a 403, or no answer (SPEC-0002, FR19; ADR-0022). Asked
 * once, in the browser: the server render stays the guest's (ADR-0023). Undefined while
 * it is being asked.
 */
export type EditAccess = ReadonlySet<string> | null | undefined;

/** Actions that read the staff pages, not edits: alone, they open no edit mode. */
const readingActions = new Set([
  'staffMenu.list',
  'staffMenu.listDeleted',
  'staffMenu.findTexts',
  'staffCategory.list',
  'staffCategory.listDeleted',
  'staffCategory.findTexts',
  'staffDish.list',
  'staffDish.listDeleted',
  'staffDish.findTexts',
]);

/** Whether the person may make at least one edit of the menu here. */
export function canEditAnything(allowed: ReadonlySet<string>): boolean {
  return [...allowed].some(
    (action) => action.startsWith('staff') && !readingActions.has(action),
  );
}

export function useEditAccess(): EditAccess {
  const getApiClient = useApiClient();
  const [access, setAccess] = useState<EditAccess>(undefined);

  useEffect(() => {
    let current = true;
    getApiClient()
      .rbac.getAllowedActions()
      .then((result) => {
        if (!current) {
          return;
        }
        const allowed =
          result.outcome === 'success' ? new Set(result.data.actions) : null;
        setAccess(allowed && canEditAnything(allowed) ? allowed : null);
      });
    return () => {
      current = false;
    };
  }, [getApiClient]);

  return access;
}
