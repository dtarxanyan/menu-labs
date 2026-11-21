'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useEditAccess, type EditAccess } from './edit-access';
import { EditModeLoader } from './edit-mode-loader';

/** Which page edit mode opens on: the restaurant's home page, or one menu. */
export type EditedPage = { kind: 'home' } | { kind: 'menu'; slug: string };

type EditModeState = { access: EditAccess; startEditing: () => void };

const EditModeContext = createContext<EditModeState>({
  access: null,
  startEditing: () => undefined,
});

/** What a page's "Edit" button needs: who may edit here, and how to start. */
export function useEditMode(): EditModeState {
  return useContext(EditModeContext);
}

/**
 * Wraps a guest's page: asks once whether the person may edit here, and while editing
 * draws edit mode — a chunk loaded only then — instead of the guest's page. "Done" asks
 * the server for the page again, so the guest's page shows what was saved (ADR-0023;
 * ML-0019 planning).
 */
export function EditModeHost({
  page,
  children,
}: {
  page: EditedPage;
  children: ReactNode;
}) {
  const access = useEditAccess();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const startEditing = useCallback(() => setEditing(true), []);
  const state = useMemo(
    () => ({ access, startEditing }),
    [access, startEditing],
  );

  if (editing && access) {
    return (
      <EditModeLoader
        page={page}
        allowed={access}
        onDone={() => {
          setEditing(false);
          router.refresh();
        }}
      />
    );
  }
  return (
    <EditModeContext.Provider value={state}>
      {children}
    </EditModeContext.Provider>
  );
}
