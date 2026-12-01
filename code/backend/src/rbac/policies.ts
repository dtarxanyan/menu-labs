import {
  hasFullAccountantAccess,
  hasFullAdminAccess,
  hasFullCookAccess,
  hasFullOwnerAccess,
} from './permissions';

/**
 * A signed-in person at the restaurant in scope, with the permissions their role
 * assignments there hand them (ADR-0022). What a policy decides on.
 */
export type PersonHere = {
  identityId: string;
  permissions: ReadonlySet<string>;
};

/**
 * Whether the person may perform an action (ADR-0022). It checks permissions, never a
 * role's name. Records a restaurant owns are already limited to it by the scoping, so a
 * policy needs no record until an action must check one it does not cover.
 */
export type Policy = (person: PersonHere) => boolean;

const staffPermissions = [
  hasFullOwnerAccess,
  hasFullAdminAccess,
  hasFullCookAccess,
  hasFullAccountantAccess,
];

/**
 * Anyone who works at this restaurant: any one of the staff permissions (ML-0014
 * planning). For what every staff member may do — their session, signing out, the list
 * of what they may do.
 */
export const basePolicy: Policy = (person) =>
  staffPermissions.some((permission) => person.permissions.has(permission));

/** The Owner and the Admin edit every part of the menu (SPEC-0002, FR28). */
export const editMenuPolicy: Policy = (person) =>
  person.permissions.has(hasFullOwnerAccess) ||
  person.permissions.has(hasFullAdminAccess);

/**
 * The menu in full, with what guests do not see: the Owner, the Admin and the Cook, who
 * sees the pages as staff do; never the Accountant, who sees what a guest sees
 * (SPEC-0002, FR28, §11).
 */
export const readFullMenuPolicy: Policy = (person) =>
  editMenuPolicy(person) || person.permissions.has(hasFullCookAccess);

/**
 * Showing and hiding a dish: the Owner, the Admin, and the Cook — the one edit a cook may
 * make, when a dish runs out (SPEC-0002, FR28).
 */
export const showOrHideDishPolicy: Policy = (person) =>
  editMenuPolicy(person) || person.permissions.has(hasFullCookAccess);

/**
 * A restaurant's areas and tables: the Owner and the Admin (SPEC-0003, FR11, §12). Its own
 * policy, not `editMenuPolicy`, so tables can part from the menu later (ML-0027 planning).
 */
export const manageSpotsPolicy: Policy = (person) =>
  person.permissions.has(hasFullOwnerAccess) ||
  person.permissions.has(hasFullAdminAccess);
