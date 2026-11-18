# Backend modules

_One folder per NestJS module in `code/backend/src/`, each with a `README.md` written from
[`module-template.md`](../../../.claude/templates/module-template.md). The folder can hold
more — diagrams, flows — as the module grows._

Kinds ([ADR-0027](../adr/ADR-0027-management-and-plain-modules.md)): a **plain** module
owns its tables and imports only the foundation; a **management** module puts an area
together from plain ones and imports no other management module; `database` and
`storage` are the foundation every module stands on
([ADR-0029](../adr/ADR-0029-storage-disks.md)). A test checks it (`tests/unit/app/module-imports.spec.ts`).

| Module                                             | Kind       | Responsibility                                                                                                                                                | Tables                                                                  |
| -------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [auth](auth/README.md)                             | management | Sign-up and sign-in, the SSO session and a restaurant's tokens; the scope of an address; the guard, the gate and the allowed actions                          | `identities`, `sign_ins`, `tokens`, `one_time_codes`, `failed_sign_ins` |
| [category](category/README.md)                     | plain      | A restaurant's categories and their texts per language                                                                                                        | `categories`, `category_translations`                                   |
| [company](company/README.md)                       | plain      | The companies inside a partner, which group its restaurants                                                                                                   | `companies`                                                             |
| [component-variant](component-variant/README.md)   | plain      | Which variant of each kind of component a restaurant's pages are drawn with                                                                                   | `component_variants`                                                    |
| [database](database/README.md)                     | foundation | The connection to Postgres; scopes every query to the current partner and restaurant                                                                          | None                                                                    |
| [dish](dish/README.md)                             | plain      | A restaurant's dishes and their texts per language                                                                                                            | `dishes`, `dish_translations`                                           |
| [images](images/README.md)                         | plain      | A restaurant's images — their rows, statuses, proportions and sizes — on a `storage` disk                                                                     | `images`, `image_proportions`                                           |
| [menu](menu/README.md)                             | plain      | A restaurant's menus and their texts per language; "Main menu" for a new restaurant                                                                           | `menus`, `menu_translations`                                            |
| [menu-history](menu-history/README.md)             | plain      | Keeps who changed what in a restaurant's menu, row by row, before and after                                                                                   | `menu_history`                                                          |
| [menu-management](menu-management/README.md)       | management | The menu put together: its endpoints, every edit with its history, the restaurant's publishing; the places of categories in menus and of dishes in categories | `menu_categories`, `dish_categories`                                    |
| [pages](pages/README.md)                           | plain      | The web addresses: which partner a domain is, and every page's address across apps                                                                            | `domains`                                                               |
| [restaurant](restaurant/README.md)                 | plain      | The restaurants inside a partner, as the current scope may see them; creates one with its slug                                                                | `restaurants`                                                           |
| [storage](storage/README.md)                       | foundation | Every file the platform keeps, through disks chosen by configuration — Cloudflare Images, or in memory                                                        | None                                                                    |
| [storage-management](storage-management/README.md) | management | The routes of the platform's files: asking for an image's upload                                                                                              | None                                                                    |
| [rbac](rbac/README.md)                             | plain      | Who holds which role where, and the permissions and policies that come of it                                                                                  | `roles`, `role_assignments`, `permissions`, `role_permissions`          |
