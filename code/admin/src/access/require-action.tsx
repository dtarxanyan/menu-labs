import type { ReactNode } from 'react';
import { useSession } from '@/session/session-context';
import { NotAvailable } from './not-available';

/**
 * A page only for those allowed its action; anyone else gets "not available" in its
 * place (react-dev.md, Routing). It hides the page — the API refuses the calls by itself.
 */
export function RequireAction({
  action,
  children,
}: {
  action: string;
  children: ReactNode;
}) {
  const { allowedActions } = useSession();
  return allowedActions.includes(action) ? children : <NotAvailable />;
}
