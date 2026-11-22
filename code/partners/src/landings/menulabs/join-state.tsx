'use client';

import { Button } from '@menu-labs/shared/ui/components/button';
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

/** The dialog's two tabs (SPEC-0002, FR39). */
export type JoinTab = 'signUp' | 'signIn';

type JoinState = {
  /** The tab the dialog is open on, or null while it is closed. */
  openTab: JoinTab | null;
  open: (tab: JoinTab) => void;
  close: () => void;
};

const JoinStateContext = createContext<JoinState | null>(null);

/** Holds whether the sign-up and sign-in dialog is open, and on which tab. */
export function JoinStateProvider({ children }: { children: ReactNode }) {
  const [openTab, setOpenTab] = useState<JoinTab | null>(null);
  const state = useMemo(
    () => ({ openTab, open: setOpenTab, close: () => setOpenTab(null) }),
    [openTab],
  );
  return (
    <JoinStateContext.Provider value={state}>
      {children}
    </JoinStateContext.Provider>
  );
}

export function useJoinState(): JoinState {
  const state = useContext(JoinStateContext);
  if (!state) {
    throw new Error('useJoinState needs a JoinStateProvider above it');
  }
  return state;
}

/** A button anywhere on the page that opens the dialog on its tab. */
export function JoinButton({
  tab,
  ...buttonProps
}: { tab: JoinTab } & Omit<ComponentProps<typeof Button>, 'onClick'>) {
  const { open } = useJoinState();
  return <Button type="button" onClick={() => open(tab)} {...buttonProps} />;
}
