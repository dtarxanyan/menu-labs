export interface IdentityRepository {
  /**
   * A new staff identity. `email` is already in lower case. Throws
   * `EmailAlreadyRegisteredError` when another identity has it.
   */
  createIdentity(identity: {
    email: string;
    passwordHash: string;
  }): Promise<{ id: string }>;

  /**
   * The staff identity with `email`, which is already in lower case, or null — a guest
   * is never found (ML-0026).
   */
  findIdentityByEmail(
    email: string,
  ): Promise<{ id: string; passwordHash: string } | null>;

  /** The email of the identity, or null when there is none. */
  findEmailById(identityId: string): Promise<string | null>;
}

export const identityRepositoryToken = Symbol('IdentityRepository');
