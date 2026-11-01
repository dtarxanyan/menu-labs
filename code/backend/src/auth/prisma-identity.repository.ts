import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { isUniqueViolation } from '../database/unique-violation';
import { EmailAlreadyRegisteredError } from './errors/email-already-registered.error';
import type { IdentityRepository } from './identity.repository';

@Injectable()
export class PrismaIdentityRepository implements IdentityRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createIdentity(identity: {
    email: string;
    passwordHash: string;
  }): Promise<{ id: string }> {
    try {
      return await this.prisma.client.identity.create({
        data: identity,
        select: { id: true },
      });
    } catch (error) {
      if (isUniqueViolation(error, 'identities_email_key')) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }
}
