'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState, type ReactNode } from 'react';
import { useEditAccess } from './edit-access';
import type { EditedPage } from './edit-mode-host';
import { EditModeLoader } from './edit-mode-loader';

/** The page an address names: the home page, a menu, or none the staff can open. */
export function pageAt(pathname: string): EditedPage | null {
  if (pathname === '/') {
    return { kind: 'home' };
  }
  const menu = /^\/menu\/([^/]+)\/?$/.exec(pathname);
  return menu ? { kind: 'menu', slug: decodeURIComponent(menu[1]) } : null;
}

/**
 * The 404 page, asked in the browser whether the person may edit here: a guest keeps the
 * 404; staff see the page itself from the staff endpoints — an unpublished restaurant or
 * menu, marked "Not published" — with "Edit" (SPEC-0002, AC11; ML-0019 planning). The
 * server never learns who asked (ADR-0023).
 */
export function UnpublishedPageForStaff({
  children,
}: {
  /** The 404 page a guest sees. */
  children: ReactNode;
}) {
  const pathname = usePathname();
  // One page per address: a new one each render would read the staff page again.
  const page = useMemo(() => pageAt(pathname), [pathname]);
  const access = useEditAccess();
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  if (!page || !access) {
    return children;
  }
  return (
    <EditModeLoader
      page={page}
      allowed={access}
      editing={editing}
      onStartEditing={() => setEditing(true)}
      onDone={() => {
        setEditing(false);
        // Published now, the server draws the guest's page in place of the 404.
        router.refresh();
      }}
      notFound={children}
    />
  );
}
