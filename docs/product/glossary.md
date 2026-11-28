# Glossary

Shared vocabulary for the platform. Define terms once here; link to them from specs.

- **Partner** — a reseller that sells the platform to restaurants, on its own domain. The unit of isolation on the platform.
- **Company** — a business inside a Partner that owns one or more Restaurants. It groups them; it is not a level of isolation.
- **Restaurant** — one restaurant, inside a Partner and a Company. The second level of isolation.
- **Domain** — a web address (hostname), such as `menulabs.com`, that a Partner is reached on. Not the business-logic sense of the word.
- **Slug** — a short name in an address: `demo` in `demo.menulabs.com` for a Restaurant, `main` in `/menu/main` for a Menu.
- **Restaurant address** — a Restaurant's own web address: its Slug under its Partner's Domain, such as `demo.menulabs.com`. Not the Partner's Domain itself.
- **Restaurant's home page** — the page at a Restaurant address's root that lists its published Menus. Not the Partner's page.
- **Demo Restaurant** — the Restaurant the seed creates for local work and demos. Not a real customer.
- **Position** — a part of the kitchen or the bar (e.g. hot dishes, the grill, the bar) that receives its part of an order.
- **Sort order** — an item's place among its siblings: a Menu among the Restaurant's Menus, a Category in a Menu, a Dish in a Category. Differs from Position, which is a part of the kitchen.
- **Cabinet** — a registered guest's personal account area.
- **User** — a staff member who holds a Role assignment in a Company or in one of its Restaurants, and works in the Admin Interface. A Guest is not a User, and neither is a Partner.
- **Role** — a User's access level: Owner, Admin, Cook, or Accountant. It hands the User a set of Permissions.
- **Role assignment** — a person's Role in a whole Company, or in one of its Restaurants.
- **Permission** — one thing a User is allowed to do. A Role is a set of Permissions.
- **Admin Interface** — the web dashboard staff use to run a Restaurant. Despite the name, it is not only for the Admin role.
- **Identity** — a person's one sign-in for the whole platform: an email and a password. Every account the person holds — staff, guest — belongs to it.
- **SSO session** — one sign-in of a person, with one lifetime, from which their sign-in at each Restaurant is issued.
- **One-time code** — a short-lived code, usable once, that carries a signed-in person from their Partner's Domain to their Restaurant's address.
- **Guest** — a diner using the guest-facing app via NFC/QR; may be anonymous or registered (see Cabinet). A Guest is not a User and has no Role.
- **Menu** — one of a Restaurant's menus, made of Categories and their Dishes, at its own address. Not the whole of what the Restaurant offers.
- **Main menu** — the Menu every Restaurant starts with, at `/menu/main`. Not a special kind of Menu: it can be renamed, unpublished or deleted like any other.
- **Category** — a group of Dishes inside Menus. One Category can be in several Menus.
- **Dish** — one item of a Menu, with a name and a price. One Dish can be in several Categories.
- **Place** — a Category's standing in one Menu, or a Dish's in one Category: its Sort order there and, for a Category, its own Hidden flag and Time window. Not the Category or the Dish itself.
- **Time window** — the hours of a day, in the Restaurant's time zone, in which Guests see a Category. Differs from Hidden, which takes it away at any hour.
- **Published** — open to Guests; said of a Restaurant or a Menu. Differs from Hidden, which is said of a Category or a Dish.
- **Hidden** — switched off for Guests by staff; said of a Category or a Dish. Differs from Published, which is said of a Restaurant or a Menu.
- **Edit mode** — the Restaurant's guest pages with editing tools turned on, for staff whose Permissions allow it. Not the Admin Interface.
- **Take out / Put in** — removing a Dish from a Category, or a Category from a Menu, and adding it back; the Dish or Category itself stays. Differs from Delete, which removes it everywhere.
- **Menu history** — the record of every edit of a Restaurant's Menus, Categories and Dishes: what was done, by whom, when.
- **Component variant** — one of the looks a kind of page component can take, chosen per Restaurant.
- **Partner's page** — the landing page at the root of a Partner's domain, where restaurants sign up and staff sign in. Its look is a landing variant of its own, not a Component variant.
- **Image preset** — a named size an image is shown at: thumbnail, card or full.
- **Image proportion** — the shape, width to height, that a Restaurant's images of one kind (a Dish's or a Category's) are cut to. Differs from an Image preset, which is a size.
- **Disk** — a named place files are kept, chosen in the settings, such as Cloudflare Images. Not a computer's disk.
