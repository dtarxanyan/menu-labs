# Glossary

Shared vocabulary for the platform. Define terms once here; link to them from specs.

- **Partner** — a reseller that sells the platform to restaurants, on its own domain. The unit of isolation on the platform.
- **Restaurant** — one restaurant, inside a Partner. The second level of isolation.
- **Domain** — a web address (hostname), such as `menulabs.com`, that a Partner is reached on. Not the business-logic sense of the word.
- **Slug** — a Restaurant's short name in its address: `demo` in `demo.menulabs.com`. Unique within its Partner.
- **Position** — a kitchen station (e.g. hot dishes) that receives its part of an order.
- **Cabinet** — a registered guest's personal account area.
- **User** — a staff member with an account (a restaurant staff account) on one Restaurant. A User always holds a Role, and works in the Admin Interface. A Guest is not a User, and neither is a Partner.
- **Role** — a User's access level: Owner, Admin, Cook, or Accountant. The Role decides what the User can see and do in the Admin Interface.
- **Admin Interface** — the web dashboard staff use to run a Restaurant. Open to every Role, with each Role seeing only its own part. Despite the name, it is not limited to the Admin role.
- **Identity** — a person's one sign-in for the whole platform: an email and a password. Every account the person holds — staff, guest — belongs to it.
- **One-time code** — a short-lived code, usable once, that carries a signed-in person from their Partner's Domain to their Restaurant's address.
- **Guest** — a diner using the guest-facing app via NFC/QR; may be anonymous or registered (see Cabinet). A Guest is not a User and has no Role.
