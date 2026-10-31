import { ScopeContextService } from '../../../src/database/scope-context.service';

describe('ScopeContextService', () => {
  const scopeContext = new ScopeContextService();

  it('has no scope outside runWithScope', () => {
    expect(scopeContext.currentScope()).toBeUndefined();
  });

  it('gives the scope to everything the work calls, including after an await', async () => {
    const seen = await scopeContext.runWithScope(
      { partnerId: 'partner-a', restaurantId: 'restaurant-a' },
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 1));
        return scopeContext.currentScope();
      },
    );

    expect(seen).toEqual({
      partnerId: 'partner-a',
      restaurantId: 'restaurant-a',
    });
    expect(scopeContext.currentScope()).toBeUndefined();
  });

  it('gives the scope to lazy work that only starts when awaited, as a Prisma query does', async () => {
    const lazyQuery: PromiseLike<unknown> = {
      then: (onFulfilled) =>
        Promise.resolve(scopeContext.currentScope()).then(onFulfilled),
    };

    const seen = await scopeContext.runWithScope(
      { partnerId: 'partner-a' },
      () => lazyQuery,
    );

    expect(seen).toEqual({ partnerId: 'partner-a' });
  });

  it('keeps two pieces of work running at once apart', async () => {
    const readAfterDelay = (delay: number) =>
      new Promise((resolve) =>
        setTimeout(() => resolve(scopeContext.currentScope()), delay),
      );

    const [first, second] = await Promise.all([
      scopeContext.runWithScope({ partnerId: 'partner-a' }, () =>
        readAfterDelay(5),
      ),
      scopeContext.runWithScope({ partnerId: 'partner-b' }, () =>
        readAfterDelay(1),
      ),
    ]);

    expect(first).toEqual({ partnerId: 'partner-a' });
    expect(second).toEqual({ partnerId: 'partner-b' });
  });
});
