// The permissions the migrations create — one per role for now (ADR-0022). Policies check
// these, never a role's name; finer ones come by a migration, and are added here with it.
export const hasFullOwnerAccess = 'has_full_owner_access';
export const hasFullAdminAccess = 'has_full_admin_access';
export const hasFullCookAccess = 'has_full_cook_access';
export const hasFullAccountantAccess = 'has_full_accountant_access';
