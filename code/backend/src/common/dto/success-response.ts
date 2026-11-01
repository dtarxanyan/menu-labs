/**
 * Every success body is `{ data, meta? }` (nest-dev.md, Serialization). Each endpoint's
 * response class extends this one and names exactly what it sends.
 */
export abstract class SuccessResponse<Data, Meta = never> {
  constructor(
    readonly data: Data,
    readonly meta?: Meta,
  ) {}
}
