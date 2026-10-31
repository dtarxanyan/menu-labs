import { addScopeToArguments } from '../../../src/database/scope.extension';

const partnerScope = { partnerId: 'partner-a' };
const restaurantScope = {
  partnerId: 'partner-a',
  restaurantId: 'restaurant-a',
};

describe('addScopeToArguments', () => {
  it('ANDs the partner onto a read of a partner-owned table', () => {
    expect(
      addScopeToArguments('partnerOwned', partnerScope, 'findMany', {
        where: { name: 'Pizza' },
        take: 5,
      }),
    ).toEqual({
      where: { name: 'Pizza', AND: [{ partnerId: 'partner-a' }] },
      take: 5,
    });
  });

  it("keeps the caller's own AND conditions", () => {
    expect(
      addScopeToArguments('partnerOwned', partnerScope, 'findFirst', {
        where: { AND: { name: 'Pizza' } },
      }),
    ).toEqual({
      where: { AND: [{ name: 'Pizza' }, { partnerId: 'partner-a' }] },
    });
  });

  it("does not overwrite a caller's filter for another partner — it ANDs, so nothing matches", () => {
    expect(
      addScopeToArguments('partnerOwned', partnerScope, 'findMany', {
        where: { partnerId: 'partner-b' },
      }),
    ).toEqual({
      where: { partnerId: 'partner-b', AND: [{ partnerId: 'partner-a' }] },
    });
  });

  it('narrows the restaurant table to the partner when no restaurant is in scope', () => {
    expect(
      addScopeToArguments('restaurant', partnerScope, 'findMany', {}),
    ).toEqual({ where: { AND: [{ partnerId: 'partner-a' }] } });
  });

  it('narrows the restaurant table to its own row when a restaurant is in scope', () => {
    expect(
      addScopeToArguments('restaurant', restaurantScope, 'findMany', {}),
    ).toEqual({
      where: { AND: [{ partnerId: 'partner-a', id: 'restaurant-a' }] },
    });
  });

  it('narrows the partners table to the partner itself', () => {
    expect(
      addScopeToArguments('partner', partnerScope, 'findMany', {}),
    ).toEqual({ where: { AND: [{ id: 'partner-a' }] } });
  });

  it('sets the partner on a created restaurant, over any partner the caller gave', () => {
    expect(
      addScopeToArguments('restaurant', partnerScope, 'create', {
        data: { name: 'Demo', slug: 'demo', partnerId: 'partner-b' },
      }),
    ).toEqual({
      data: { name: 'Demo', slug: 'demo', partnerId: 'partner-a' },
    });
  });

  it('sets both keys on every row of a createMany for a restaurant-owned table', () => {
    expect(
      addScopeToArguments('restaurantOwned', restaurantScope, 'createMany', {
        data: [{ name: 'Soup' }, { name: 'Salad' }],
      }),
    ).toEqual({
      data: [
        { name: 'Soup', partnerId: 'partner-a', restaurantId: 'restaurant-a' },
        { name: 'Salad', partnerId: 'partner-a', restaurantId: 'restaurant-a' },
      ],
    });
  });

  it('scopes both the lookup and the created row of an upsert', () => {
    expect(
      addScopeToArguments('restaurant', partnerScope, 'upsert', {
        where: { id: 'restaurant-a' },
        create: { name: 'Demo', slug: 'demo' },
        update: { name: 'Demo' },
      }),
    ).toEqual({
      where: { id: 'restaurant-a', AND: [{ partnerId: 'partner-a' }] },
      create: { name: 'Demo', slug: 'demo', partnerId: 'partner-a' },
      update: { name: 'Demo' },
    });
  });

  it('narrows an update to the scope and keeps the change itself', () => {
    expect(
      addScopeToArguments('restaurant', partnerScope, 'update', {
        where: { id: 'restaurant-a' },
        data: { name: 'Renamed' },
      }),
    ).toEqual({
      where: { id: 'restaurant-a', AND: [{ partnerId: 'partner-a' }] },
      data: { name: 'Renamed' },
    });
  });

  it.each([
    ['update', { data: { partnerId: 'partner-b' } }, 'partnerId'],
    ['updateMany', { data: { restaurantId: 'restaurant-b' } }, 'restaurantId'],
    [
      'updateManyAndReturn',
      { data: { partner: { connect: { id: 'partner-b' } } } },
      'partner',
    ],
    [
      'upsert',
      { where: {}, create: {}, update: { partnerId: 'partner-b' } },
      'partnerId',
    ],
  ])(
    'refuses %s that would move a row to another owner',
    (operation, operationArguments, key) => {
      expect(() =>
        addScopeToArguments(
          'restaurantOwned',
          restaurantScope,
          operation,
          operationArguments,
        ),
      ).toThrow(`${operation} may not change ${key}`);
    },
  );

  it('refuses a restaurant-owned table when no restaurant is in scope', () => {
    expect(() =>
      addScopeToArguments('restaurantOwned', partnerScope, 'findMany', {}),
    ).toThrow('A restaurant-owned table needs a restaurant in scope');
  });

  it('refuses an operation it does not know how to narrow', () => {
    expect(() =>
      addScopeToArguments('partnerOwned', partnerScope, 'someNewOperation', {}),
    ).toThrow('The scope does not know how to narrow "someNewOperation"');
  });
});
