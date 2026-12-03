import type { SessionData } from '@menu-labs/shared/api';
import { createContext, useContext, type ReactNode } from 'react';

/** Who is signed in, and what they may do here — known before any page is drawn. */
export type SignedIn = {
  session: SessionData;
  allowedActions: string[];
};

const SessionContext = createContext<SignedIn | null>(null);

export function SessionProvider({
  signedIn,
  children,
}: {
  signedIn: SignedIn;
  children: ReactNode;
}) {
  return (
    <SessionContext.Provider value={signedIn}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SignedIn {
  const signedIn = useContext(SessionContext);
  if (!signedIn) {
    throw new Error('useSession is used outside SessionProvider');
  }
  return signedIn;
}
