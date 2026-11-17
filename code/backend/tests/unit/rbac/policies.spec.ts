import {
  hasFullAccountantAccess,
  hasFullAdminAccess,
  hasFullCookAccess,
  hasFullOwnerAccess,
} from '../../../src/rbac/permissions';
import { basePolicy, showOrHideDishPolicy } from '../../../src/rbac/policies';

const personWith = (...permissions: string[]) => ({
  identityId: 'anna',
  permissions: new Set(permissions),
});

describe('basePolicy', () => {
  it.each([
    hasFullOwnerAccess,
    hasFullAdminAccess,
    hasFullCookAccess,
    hasFullAccountantAccess,
  ])('lets in anyone holding %s', (permission) => {
    expect(basePolicy(personWith(permission))).toBe(true);
  });

  // AC4 — no role here, no permission, so 403
  it('keeps out a person with no permission here', () => {
    expect(basePolicy(personWith())).toBe(false);
  });

  it('keeps out a permission that is not a staff one', () => {
    expect(basePolicy(personWith('has_something_else'))).toBe(false);
  });
});

describe('showOrHideDishPolicy', () => {
  // AC8 — the cook shows and hides a dish
  it.each([hasFullOwnerAccess, hasFullAdminAccess, hasFullCookAccess])(
    'lets in anyone holding %s',
    (permission) => {
      expect(showOrHideDishPolicy(personWith(permission))).toBe(true);
    },
  );

  // AC8 — the accountant sees what a guest sees, and edits nothing
  it('keeps out the accountant', () => {
    expect(showOrHideDishPolicy(personWith(hasFullAccountantAccess))).toBe(
      false,
    );
  });
});
