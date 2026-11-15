import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { DomainRepository } from './domain.repository';

@Injectable()
export class PrismaDomainRepository implements DomainRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPartnerIdByHostname(hostname: string): Promise<string | null> {
    const domain = await this.prisma.client.domain.findUnique({
      // Stored in lower case only (a check in the database); hostnames ignore case.
      where: { hostname: hostname.toLowerCase() },
      select: { partnerId: true },
    });
    return domain?.partnerId ?? null;
  }

  async listHostnamesOfPartner(partnerId: string): Promise<string[]> {
    const domains = await this.prisma.client.domain.findMany({
      where: { partnerId },
      select: { hostname: true },
      orderBy: { hostname: 'asc' },
    });
    return domains.map((domain) => domain.hostname);
  }
}
