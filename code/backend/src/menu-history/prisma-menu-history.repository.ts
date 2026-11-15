import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { MenuHistoryRepository } from './menu-history.repository';
import type { HistoryRecords } from './menu-history.service';

@Injectable()
export class PrismaMenuHistoryRepository implements MenuHistoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createMenuHistory(menuHistory: {
    actionName: string;
    identityId: string;
    recordsBefore: HistoryRecords;
    recordsAfter: HistoryRecords;
  }): Promise<void> {
    // No partnerId or restaurantId: the scope gives them (nest-dev.md, Multi-Tenancy
    // Scoping).
    await this.prisma.client.menuHistory.create({
      data: menuHistory,
      select: { id: true },
    });
  }
}
