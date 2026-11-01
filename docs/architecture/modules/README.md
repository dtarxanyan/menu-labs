# Backend modules

_One folder per NestJS module in `code/backend/src/`, each with a `README.md` written from
[`module-template.md`](../../../.claude/templates/module-template.md). The folder can hold
more — diagrams, flows — as the module grows._

| Module | Responsibility | Tables |
|--------|----------------|--------|
| [auth](auth/README.md) | Sign-up and sign-in for every kind of account; every endpoint closed unless public | `identities`, `one_time_codes` |
| [database](database/README.md) | The connection to Postgres; scopes every query to the current partner and restaurant | None |
| [domain](domain/README.md) | Finds which partner, and which restaurant, a web address belongs to | `domains` |
| [restaurant](restaurant/README.md) | The restaurants inside a partner, as the current scope may see them; creates one with its slug | `restaurants` |
| [staff](staff/README.md) | Restaurant staff accounts, each linked to an identity | `restaurant_staff` |
