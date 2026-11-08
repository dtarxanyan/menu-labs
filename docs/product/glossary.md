# Glossary

Shared vocabulary for the platform. Define terms once here; link to them from specs.

- **Partner** — a reseller that sells the platform to restaurants, on its own domain. The unit of isolation on the platform.
- **Company** — a business inside a Partner that owns one or more Restaurants. It groups them; it is not a level of isolation.
- **Restaurant** — one restaurant, inside a Partner and a Company. The second level of isolation.
- **Domain** — a web address (hostname), such as `menulabs.com`, that a Partner is reached on. Not the business-logic sense of the word.
- **Slug** — a Restaurant's short name in its address: `demo` in `demo.menulabs.com`. Unique within its Partner.
- **Position** — a kitchen station (e.g. hot dishes) that receives its part of an order.
- **Cabinet** — a registered guest's personal account area.
- **User** — a staff member who holds a Role assignment in a Company or in one of its Restaurants, and works in the Admin Interface. A Guest is not a User, and neither is a Partner.
- **Role** — a User's access level: Owner, Admin, Cook, or Accountant. The Role decides what the User can see and do in the Admin Interface.
- **Role assignment** — a person's Role in a whole Company, or in one of its Restaurants.
- **Admin Interface** — the web dashboard staff use to run a Restaurant. Open to every Role, with each Role seeing only its own part. Despite the name, it is not limited to the Admin role.
- **Identity** — a person's one sign-in for the whole platform: an email and a password. Every account the person holds — staff, guest — belongs to it.
- **SSO session** — one sign-in of a person, with one lifetime, from which their sign-in at each Restaurant is issued.
- **One-time code** — a short-lived code, usable once, that carries a signed-in person from their Partner's Domain to their Restaurant's address.
- **Guest** — a diner using the guest-facing app via NFC/QR; may be anonymous or registered (see Cabinet). A Guest is not a User and has no Role.
