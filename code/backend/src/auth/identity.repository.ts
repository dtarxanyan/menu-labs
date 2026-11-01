export interface IdentityRepository {
  /**
   * A new identity. `email` is already in lower case. Throws
   * `EmailAlreadyRegisteredError` when another identity has it.
   */
  createIdentity(identity: {
    email: string;
    passwordHash: string;
  }): Promise<{ id: string }>;
}

export const identityRepositoryToken = Symbol('IdentityRepository');
