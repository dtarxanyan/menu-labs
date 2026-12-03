/**
 * The action each page needs, as the API names it (`<controller>.<method>`, ADR-0022).
 * "Tables" needs the list of tables: the Owner and the Admin have it, the Cook and the
 * Accountant do not (SPEC-0003, FR11).
 */
export const tablesPageAction = 'staffSpot.list';
