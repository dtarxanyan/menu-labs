# Glossary

Shared vocabulary for the platform. Define terms once here; link to them from specs.

- **Partner** — a reseller that sells the platform to restaurants, operating on its own
  domain. **The unit of isolation:** one `partner_id` per partner, shared by all of that
  partner's restaurants ([ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md)).
  Brings restaurants on through its sign-up link; sees only a list of them and a closed
  set of high-level fields, never their menus, orders, or money. One partner exists
  today: MenuLabs, seeded by hand.
- **Restaurant** — one restaurant, inside a partner. The second scope level: everything a
  restaurant owns carries both `partner_id` and `restaurant_id`. Belongs to its partner
  permanently and cannot be moved.
- **Position** — a kitchen station (e.g. hot dishes) that receives its part of an order.
- **Cabinet** — a registered guest's personal account area.
- **User** — a staff member with an account on one Restaurant. A User always holds a Role, and works in the Admin Interface. One account belongs to exactly one restaurant; nobody works at two ([ADR-0011](../architecture/adr/ADR-0011-separate-account-tables.md)). A Guest is not a User, and neither is a Partner.
- **Role** — a User's access level: Owner, Admin, Cook, or Accountant. The Role decides what the User can see and do in the Admin Interface.
- **Admin Interface** — the web dashboard staff use to run a Restaurant, reached at `/admin` under the restaurant's address. Open to every Role, with each Role seeing only its own part. Despite the name, it is not limited to the Admin role.
- **Guest** — a diner using the guest-facing app via NFC/QR; may be anonymous or registered (see Cabinet). A Guest is not a User and has no Role.
