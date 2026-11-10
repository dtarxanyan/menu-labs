import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { CompanyRepository } from './company.repository';

@Injectable()
export class PrismaCompanyRepository implements CompanyRepository {
  constructor(private readonly prisma: PrismaService) {}

  createCompany(company: { name: string }): Promise<{ id: string }> {
    // No partnerId: the scope gives it (nest-dev.md, Multi-Tenancy Scoping).
    return this.prisma.client.company.create({
      data: company,
      select: { id: true },
    });
  }
}
