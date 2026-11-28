'use client';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@menu-labs/shared/ui/components/dialog';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@menu-labs/shared/ui/components/tabs';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { SignInForm } from '@/sign-in/sign-in-form';
import { SignUpForm } from '@/sign-up/sign-up-form';
import { useJoinState, type JoinTab } from './join-state';
import { MenulabsLogo } from './menulabs-logo';

/**
 * The address's hash that opens each tab. These addresses come from the API and other
 * apps link to them (`pages/links`, the SSO endpoint, sign-out), so every variant keeps
 * them (ADR-0030; SPEC-0002, FR39).
 */
const tabByHash: Record<string, JoinTab> = {
  '#signup': 'signUp',
  '#signin': 'signIn',
};

/** Puts the cursor in the first field of the tab shown, as the mock-up does. */
function focusFirstField(container: HTMLElement | null) {
  container
    ?.querySelector<HTMLInputElement>('[role="tabpanel"]:not([hidden]) input')
    ?.focus();
}

/**
 * Sign-up and sign-in on the partner's page (SPEC-0002, FR39): one dialog, two tabs,
 * holding the app's own forms. Opened by the page's buttons, or at once by `#signup` and
 * `#signin` — on load and whenever the hash changes.
 */
export function JoinDialog({
  restaurantAddress,
}: {
  restaurantAddress?: string;
}) {
  const translate = useTranslations('landing.join');
  const { openTab, open, close } = useJoinState();
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function openFromHash() {
      const tab = tabByHash[window.location.hash];
      if (tab) {
        open(tab);
      }
    }
    // The hash never reaches the server, so the dialog opens once the page is here.
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, [open]);

  function closeDialog() {
    close();
    // Left in the address, the hash would open the dialog again on a reload.
    if (window.location.hash in tabByHash) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search,
      );
    }
  }

  function showTab(tab: JoinTab) {
    open(tab);
    // After React has shown the other tab's panel.
    requestAnimationFrame(() => focusFirstField(content.current));
  }

  const tab = openTab ?? 'signIn';
  return (
    <Dialog
      open={openTab !== null}
      onOpenChange={(isOpen) => !isOpen && closeDialog()}
    >
      <DialogContent
        ref={content}
        showCloseButton={false}
        // The title says what the dialog is for; nothing more to describe.
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          focusFirstField(content.current);
        }}
        className="w-[min(440px,calc(100%-32px))] max-w-none gap-[18px] rounded-3xl border-0 p-6 shadow-(--shadow-soft) sm:max-w-none"
      >
        <div className="flex items-center justify-between">
          <MenulabsLogo />
          <DialogClose
            aria-label={translate('close')}
            className="grid size-9 place-items-center rounded-full bg-(--paper-tint) text-lg leading-none font-bold text-(--ink)"
          >
            <span aria-hidden="true">×</span>
          </DialogClose>
        </div>
        <DialogTitle className="text-2xl font-bold">
          {translate(tab === 'signUp' ? 'signUpTitle' : 'signInTitle')}
        </DialogTitle>
        <Tabs value={tab} onValueChange={(value) => showTab(value as JoinTab)}>
          <TabsList
            aria-label={translate('tabsLabel')}
            // shadcn sets the list's height under a condition (`group-data-[orientation=horizontal]`),
            // which a plain `h-12` does not override: the same condition does.
            className="grid w-full grid-cols-2 rounded-full bg-(--paper-tint) p-1 group-data-[orientation=horizontal]/tabs:h-12"
          >
            <TabsTrigger
              value="signIn"
              className="h-10 rounded-full text-sm font-bold text-(--ink-soft) data-[state=active]:text-(--ink)"
            >
              {translate('signInTab')}
            </TabsTrigger>
            <TabsTrigger
              value="signUp"
              className="h-10 rounded-full text-sm font-bold text-(--ink-soft) data-[state=active]:text-(--ink)"
            >
              {translate('signUpTab')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="signIn" className="mt-4 grid gap-4">
            <SignInForm restaurantAddress={restaurantAddress} />
            <SwitchLine
              question={translate('noAccount')}
              action={translate('toSignUp')}
              onClick={() => showTab('signUp')}
            />
          </TabsContent>
          <TabsContent value="signUp" className="mt-4 grid gap-4">
            <SignUpForm />
            <SwitchLine
              question={translate('haveAccount')}
              action={translate('toSignIn')}
              onClick={() => showTab('signIn')}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

/** "No account? Sign up" under a form: the other tab, one press away. */
function SwitchLine({
  question,
  action,
  onClick,
}: {
  question: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <p className="text-center text-sm text-(--ink-soft)">
      {question}{' '}
      <button
        type="button"
        onClick={onClick}
        className="font-extrabold text-(--pomegranate)"
      >
        {action}
      </button>
    </p>
  );
}
