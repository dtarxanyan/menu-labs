# Backend modules

_One folder per NestJS module in `code/backend/src/`, each with a `README.md` written from
[`module-template.md`](../../../.claude/templates/module-template.md). The folder can hold
more — diagrams, flows — as the module grows._

| Module                             | Responsibility                                                                                                              | Tables                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [auth](auth/README.md)             | Sign-up and sign-in, the SSO session on the partner's domain and a restaurant's tokens; every endpoint closed unless public | `identities`, `sign_ins`, `tokens`, `one_time_codes`, `failed_sign_ins` |
| [company](company/README.md)       | The companies inside a partner, which group its restaurants                                                                 | `companies`                                                             |
| [database](database/README.md)     | The connection to Postgres; scopes every query to the current partner and restaurant                                        | None                                                                    |
| [domain](domain/README.md)         | Finds which partner, and which restaurant, a web address belongs to                                                         | `domains`                                                               |
| [pages](pages/README.md)           | Knows every page and its address; builds every link and redirect across apps                                                | None                                                                    |
| [restaurant](restaurant/README.md) | The restaurants inside a partner, as the current scope may see them; creates one with its slug                              | `restaurants`                                                           |
| [rbac](rbac/README.md)             | Who holds which role where, and every check of what they may do                                                             | `roles`, `role_assignments`, `permissions`, `role_permissions`          |
