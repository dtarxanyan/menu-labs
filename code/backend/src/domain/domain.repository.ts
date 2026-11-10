export interface DomainRepository {
  /**
   * The partner that owns `hostname`, in any letter case, or null if no partner does.
   * Read before any partner is known, so it needs no scope (ADR-0012).
   */
  findPartnerIdByHostname(hostname: string): Promise<string | null>;

  /** Every domain of the partner `partnerId`. Needs no scope (ADR-0012). */
  listHostnamesOfPartner(partnerId: string): Promise<string[]>;
}

export const domainRepositoryToken = Symbol('DomainRepository');
