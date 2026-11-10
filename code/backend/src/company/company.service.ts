import { Inject, Injectable } from '@nestjs/common';
import {
  companyRepositoryToken,
  type CompanyRepository,
} from './company.repository';

@Injectable()
export class CompanyService {
  constructor(
    @Inject(companyRepositoryToken)
    private readonly companies: CompanyRepository,
  ) {}

  /**
   * A new company under the partner in scope (ADR-0018). Sign-up names it after the
   * restaurant (SPEC-0001, FR5).
   */
  createCompany(companyName: string): Promise<{ id: string }> {
    return this.companies.createCompany({ name: companyName });
  }
}
