import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { RoleRepository } from './role.repository';

@Injectable()
export class PrismaRoleRepository implements RoleRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findRoleIdByName(roleName: string): Promise<string | null> {
    const role = await this.prisma.client.role.findUnique({
      where: { name: roleName },
      select: { id: true },
    });
    return role?.id ?? null;
  }
}
