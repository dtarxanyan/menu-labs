export interface PartnerRepository {
  /**
   * The partner's name, for its page's title and footer. The one column `pages` reads
   * from `partners`, which it does not own and no module owns yet (ADR-0030). Read in the
   * request's scope: a request sees only its own partner's row.
   */
  findName(partnerId: string): Promise<string>;
}

export const partnerRepositoryToken = Symbol('PartnerRepository');
