import { rbacApi } from '../../../../src/api/rbac/rbac-api.js';

describe('the rbac endpoints', () => {
  const send = vi.fn();
  const rbac = rbacApi(send);

  // AC3 — the pages read the allowed actions here
  it('getAllowedActions calls its endpoint', async () => {
    await rbac.getAllowedActions();

    expect(send).toHaveBeenCalledWith('GET', '/rbac/allowed-actions');
  });
});
