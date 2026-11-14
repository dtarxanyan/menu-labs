import {
  hasFullAccountantAccess,
  hasFullAdminAccess,
  hasFullCookAccess,
  hasFullOwnerAccess,
} from '../../../src/rbac/permissions';
import { basePolicy } from '../../../src/rbac/policies';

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
