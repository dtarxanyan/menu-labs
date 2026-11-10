export interface CompanyRepository {
  /** A new company under the partner in scope. Needs a partner in scope. */
  createCompany(company: { name: string }): Promise<{ id: string }>;
}

export const companyRepositoryToken = Symbol('CompanyRepository');
