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
        // Named, not left to the column's default: sign-up makes staff (ML-0026).
        data: { ...identity, audience: 'staff' },
        select: { id: true },
      });
    } catch (error) {
      if (isUniqueViolation(error, 'identities_email_key')) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }

  createGuestIdentity(): Promise<{ id: string }> {
    return this.prisma.client.identity.create({
      data: { audience: 'public' },
      select: { id: true },
    });
  }

  async findIdentityByEmail(
    email: string,
  ): Promise<{ id: string; passwordHash: string } | null> {
    // Staff only: they are the ones who sign in by email. The database already keeps an
    // email and a password for staff alone (`identities_sign_in_by_audience`); naming the
    // audience keeps this right when another audience gets an email (ML-0026).
    const identity = await this.prisma.client.identity.findUnique({
      where: { email, audience: 'staff' },
      select: { id: true, passwordHash: true },
    });
    return identity?.passwordHash
      ? { id: identity.id, passwordHash: identity.passwordHash }
      : null;
  }

  async findEmailById(identityId: string): Promise<string | null> {
    const identity = await this.prisma.client.identity.findUnique({
      where: { id: identityId },
      select: { email: true },
    });
    return identity?.email ?? null;
  }
}
